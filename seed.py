"""
One-time script: copy data/tickets.json into the database.

Run it once after setting DATABASE_URL:
    python seed.py

Safe to run again: tickets that already exist are skipped.
"""
import json
import os
from datetime import datetime

from db import BASE_DIR, SessionLocal, Ticket, init_db, utcnow, engine

TICKETS_PATH = os.path.join(BASE_DIR, "data", "tickets.json")


def parse_time(value):
    if not value:
        return utcnow()
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def main():
    init_db()

    with open(TICKETS_PATH, encoding="utf-8") as f:
        tickets = json.load(f)

    added, skipped = 0, 0
    with SessionLocal() as db:
        for t in tickets:
            if db.get(Ticket, t["ticket_id"]):
                skipped += 1
                continue
            db.add(Ticket(
                ticket_id=t["ticket_id"],
                user_id=t.get("user_id"),
                query=t.get("query", ""),
                reason=t.get("reason"),
                category=t.get("category"),
                status=t.get("status", "pending"),
                priority=t.get("priority", "medium"),
                conversation_context=t.get("conversation_context") or [],
                resolved_by=t.get("resolved_by"),
                resolution_notes=t.get("resolution_notes"),
                created_at=parse_time(t.get("created_at")),
                updated_at=parse_time(t.get("updated_at") or t.get("created_at")),
            ))
            added += 1
        db.commit()

    print(f"Database: {engine.url.get_backend_name()}")
    print(f"Tickets added: {added}, already there (skipped): {skipped}")


if __name__ == "__main__":
    main()