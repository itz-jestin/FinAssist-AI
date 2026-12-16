from openai import OpenAI
from dotenv import load_dotenv
from sqlalchemy import select
import os
import logging

from db import SessionLocal, Ticket, utcnow

loaded_env = load_dotenv(".env")
client = OpenAI(
    api_key=os.getenv("NVIDIA_API_KEY"),
    base_url=os.getenv("BASE_URL")
)

logger = logging.getLogger(__name__)

OPEN_STATUSES = ("pending", "in_progress")


def _next_ticket_id(db) -> str:
    """TCK-0001, TCK-0002, ... based on the highest number already used."""
    ids = db.scalars(select(Ticket.ticket_id)).all()
    numbers = [
        int(t.split("-")[1])
        for t in ids
        if t.startswith("TCK-") and t.split("-")[1].isdigit()
    ]
    return f"TCK-{max(numbers, default=0) + 1:04d}"


def escalate_to_human(query, reason, user_id=None, conversation_context=None):
    with SessionLocal() as db:
        existing = db.scalars(
            select(Ticket).where(
                Ticket.user_id == user_id,
                Ticket.reason == reason,
                Ticket.status.in_(OPEN_STATUSES),
            )
        ).first()
        if existing:
            logger.info("Open ticket already exists | user=%s | ticket=%s", user_id, existing.ticket_id)
            return f"You already have an open ticket for this ({existing.ticket_id}). A human agent will follow up."

        now = utcnow()
        new_ticket = Ticket(
            ticket_id=_next_ticket_id(db),
            user_id=user_id,
            query=query,
            reason=reason,
            status="pending",
            created_at=now,
            conversation_context=format_conversation_context(conversation_context or []),
            priority="medium",
            resolved_by=None,
            resolution_notes=None,
            category=reason,
            updated_at=now,
        )
        db.add(new_ticket)
        db.commit()
        ticket_id = new_ticket.ticket_id

    logger.info("Ticket created | user=%s | ticket=%s | reason=%s", user_id, ticket_id, reason)
    return f"Escalated to human support (ticket #{ticket_id})"


def format_conversation_context(messages):
    """Keep only what the customer and assistant actually said.
    System prompts and tool results stay out of the ticket."""
    formatted = []
    for m in messages:
        role = m.get("role")
        content = m.get("content")
        if role in ("user", "assistant") and content:
            formatted.append({"role": role, "message": content})
    return formatted