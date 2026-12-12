from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uuid
import asyncio
import os
import json
import time
import logging

from logging_config import setup_logging

setup_logging()
logger = logging.getLogger("finassist.api")

from services.router_agent import run_router, ERROR_MSG  # noqa: E402

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

chat_history_lock = asyncio.Lock()

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TICKETS_PATH = os.path.join(BASE_DIR, "data/tickets.json")
CHAT_HIST_PATH = os.path.join(BASE_DIR, "data/chat_history.json")


class UserRequest(BaseModel):
    user_id: str = "user_a"
    session_verified: bool = True


class TicketUpdate(BaseModel):
    status: str
    resolution_notes: str | None = None


class AskRequest(BaseModel):
    question: str
    session_id: str


class LogoutRequest(BaseModel):
    session_id: str


sessions = {}  # session_id -> {"user_id": ..., "session_verified": ...}


def short(session_id: str) -> str:
    return session_id[:8]


@app.post("/verify")
def verify_user(data: UserRequest):
    session_id = str(uuid.uuid4())
    sessions[session_id] = {
        "user_id": data.user_id,
        "session_verified": data.session_verified,
    }
    logger.info("Session created | user=%s | verified=%s | session=%s",
                data.user_id, data.session_verified, short(session_id))
    return {"session_id": session_id}


@app.post("/ask")
async def ask(data: AskRequest):
    session = sessions.get(data.session_id)
    if not session:
        logger.warning("Rejected /ask: invalid or expired session=%s", short(data.session_id))
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please log in again.")

    logger.info("Question | user=%s | session=%s | %r",
                session["user_id"], short(data.session_id), data.question[:100])
    start = time.perf_counter()

    async with chat_history_lock:
        with open(CHAT_HIST_PATH, "r") as f:
            chat_hist = json.load(f)
        session_history = chat_hist.get(data.session_id, [])[-6:]

    async def event_generator():
        try:
            async for event in run_router(
                data.question, session["user_id"], session["session_verified"], session_history
            ):
                yield json.dumps(event) + "\n"

                if event["type"] == "done":
                    took = time.perf_counter() - start
                    if event["answer"] == ERROR_MSG:
                        logger.error("Answer failed | session=%s | %.2fs", short(data.session_id), took)
                    else:
                        logger.info("Answer done | session=%s | %.2fs", short(data.session_id), took)
                        async with chat_history_lock:
                            with open(CHAT_HIST_PATH, "r") as f:
                                hist = json.load(f)
                            hist.setdefault(data.session_id, []).extend([
                                {"role": "user", "content": data.question},
                                {"role": "assistant", "content": event["answer"]},
                            ])
                            with open(CHAT_HIST_PATH, "w") as f:
                                json.dump(hist, f, indent=2)
        except Exception:
            logger.exception("Crash while answering | session=%s", short(data.session_id))
            raise

    return StreamingResponse(event_generator(), media_type="application/x-ndjson")


@app.get("/tickets")
def get_tickets():
    with open(TICKETS_PATH) as f:
        return json.load(f)


@app.patch("/tickets/{ticket_id}")
def update_ticket(ticket_id: str, update: TicketUpdate):
    with open(TICKETS_PATH) as f:
        lst = json.load(f)
    updated_ticket = None
    for item in lst:
        if item["ticket_id"] == ticket_id:
            item["status"] = update.status
            item["resolution_notes"] = update.resolution_notes
            updated_ticket = item
            break
    if updated_ticket is None:
        logger.warning("Ticket not found: %s", ticket_id)
        raise HTTPException(status_code=404, detail="Ticket not found")
    with open(TICKETS_PATH, "w") as f:
        json.dump(lst, f, indent=2)
    logger.info("Ticket %s updated -> %s", ticket_id, update.status)
    return updated_ticket


@app.post("/logout")
async def logout_page(data: LogoutRequest):
    sessions.pop(data.session_id, None)
    async with chat_history_lock:
        helper_function(data.session_id, CHAT_HIST_PATH)
    logger.info("Logout | session=%s", short(data.session_id))
    return {"message": "Session removed successfully."}


@app.post("/hello")
def hello():
    return {"message": "Hello, world!"}


def helper_function(session_id, path):
    with open(path, "r") as f:
        history = json.load(f)
    history.pop(session_id, None)
    with open(path, "w") as f:
        json.dump(history, f, indent=2)
