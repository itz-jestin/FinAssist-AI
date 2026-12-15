from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from contextlib import asynccontextmanager
from sqlalchemy import select, delete
import uuid
import asyncio
import os
import json
import time
import logging

import httpx
from logging_config import setup_logging

setup_logging()
logger = logging.getLogger("finassist.api")

from db import SessionLocal, UserSession, ChatMessage, Ticket, init_db, utcnow, engine  # noqa: E402
from services.router_agent import run_router, ERROR_MSG  # noqa: E402


# Keep-alive: Render's free plan sleeps after ~15 min with no requests.
# Turn on with KEEP_ALIVE=true. The address is KEEP_ALIVE_URL if set,
# otherwise Render's own RENDER_EXTERNAL_URL + /health.
KEEP_ALIVE = os.getenv("KEEP_ALIVE", "false").strip().lower() in ("1", "true", "yes", "on")
KEEP_ALIVE_MINUTES = int(os.getenv("KEEP_ALIVE_MINUTES", "10"))


def keep_alive_url() -> str:
    url = os.getenv("KEEP_ALIVE_URL", "").strip()
    if url:
        return url
    base = os.getenv("RENDER_EXTERNAL_URL", "").strip().rstrip("/")
    return f"{base}/health" if base else ""


async def keep_alive_loop(url: str):
    async with httpx.AsyncClient(timeout=30) as client:
        while True:
            await asyncio.sleep(KEEP_ALIVE_MINUTES * 60)
            try:
                r = await client.get(url)
                logger.debug("Keep-alive ping -> %s", r.status_code)
            except Exception as e:
                logger.warning("Keep-alive ping failed: %s", e)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    logger.info("FinAssist API started | database=%s", engine.url.get_backend_name())

    task = None
    if KEEP_ALIVE:
        url = keep_alive_url()
        if url:
            task = asyncio.create_task(keep_alive_loop(url))
            logger.info("Keep-alive on | every %d min | %s", KEEP_ALIVE_MINUTES, url)
        else:
            logger.warning("KEEP_ALIVE=true but no address found: set KEEP_ALIVE_URL")
    else:
        logger.info("Keep-alive off")

    yield

    if task:
        task.cancel()


app = FastAPI(lifespan=lifespan)

# Local frontend + deployed frontend(s) from FRONTEND_URL (comma-separated)
allowed_origins = ["http://localhost:5173"] + [
    o.strip().rstrip("/") for o in os.getenv("FRONTEND_URL", "").split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

HISTORY_LIMIT = 6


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


def short(session_id: str) -> str:
    """First 8 characters of a session id, so logs stay readable."""
    return session_id[:8]


# ---------- database helpers ----------

def get_session(session_id: str) -> UserSession | None:
    with SessionLocal() as db:
        return db.get(UserSession, session_id)


def get_recent_history(session_id: str, limit: int = HISTORY_LIMIT) -> list[dict]:
    with SessionLocal() as db:
        rows = db.scalars(
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.id.desc())
            .limit(limit)
        ).all()
    # newest-first from the query -> flip to oldest-first for the model
    return [{"role": r.role, "content": r.content} for r in reversed(rows)]


def save_exchange(session_id: str, question: str, answer: str) -> None:
    with SessionLocal() as db:
        db.add_all([
            ChatMessage(session_id=session_id, role="user", content=question),
            ChatMessage(session_id=session_id, role="assistant", content=answer),
        ])
        db.commit()


# ---------- endpoints ----------

@app.post("/verify")
def verify_user(data: UserRequest):
    session_id = str(uuid.uuid4())
    with SessionLocal() as db:
        db.add(UserSession(
            session_id=session_id,
            user_id=data.user_id,
            session_verified=data.session_verified,
        ))
        db.commit()
    logger.info(
        "Session created | user=%s | verified=%s | session=%s",
        data.user_id, data.session_verified, short(session_id),
    )
    return {"session_id": session_id}


@app.post("/ask")
async def ask(data: AskRequest):
    session = await asyncio.to_thread(get_session, data.session_id)
    if not session:
        logger.warning("Rejected /ask: invalid or expired session=%s", short(data.session_id))
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please log in again.")

    logger.info(
        "Question | user=%s | session=%s | %r",
        session.user_id, short(data.session_id), data.question[:100],
    )
    start = time.perf_counter()
    session_history = await asyncio.to_thread(get_recent_history, data.session_id)

    async def event_generator():
        try:
            async for event in run_router(
                data.question, session.user_id, session.session_verified, session_history
            ):
                yield json.dumps(event) + "\n"

                if event["type"] == "done":
                    took = time.perf_counter() - start
                    if event["answer"] == ERROR_MSG:
                        logger.error("Answer failed | session=%s | %.2fs", short(data.session_id), took)
                    else:
                        logger.info("Answer done | session=%s | %.2fs", short(data.session_id), took)
                        await asyncio.to_thread(
                            save_exchange, data.session_id, data.question, event["answer"]
                        )
        except Exception:
            logger.exception("Crash while answering | session=%s", short(data.session_id))
            raise

    return StreamingResponse(event_generator(), media_type="application/x-ndjson")


@app.get("/tickets")
def get_tickets():
    with SessionLocal() as db:
        tickets = db.scalars(select(Ticket).order_by(Ticket.created_at)).all()
        result = [t.to_dict() for t in tickets]
    logger.debug("Returned %d tickets", len(result))
    return result


@app.patch("/tickets/{ticket_id}")
def update_ticket(ticket_id: str, update: TicketUpdate):
    with SessionLocal() as db:
        ticket = db.get(Ticket, ticket_id)
        if ticket is None:
            logger.warning("Ticket not found: %s", ticket_id)
            raise HTTPException(status_code=404, detail="Ticket not found")
        ticket.status = update.status
        ticket.resolution_notes = update.resolution_notes
        ticket.updated_at = utcnow()
        db.commit()
        result = ticket.to_dict()
    logger.info("Ticket %s updated -> %s", ticket_id, update.status)
    return result


@app.post("/logout")
def logout_page(data: LogoutRequest):
    with SessionLocal() as db:
        db.execute(delete(ChatMessage).where(ChatMessage.session_id == data.session_id))
        db.execute(delete(UserSession).where(UserSession.session_id == data.session_id))
        db.commit()
    logger.info("Logout | session=%s", short(data.session_id))
    return {"message": "Session removed successfully."}


@app.api_route("/health", methods=["GET", "HEAD"])
def health():
    """Light check for keep-alive pings and uptime monitors. Does not touch the database."""
    return {"status": "ok"}


@app.post("/hello")
def hello():
    return {"message": "Hello, world!"}