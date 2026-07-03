from __future__ import annotations

import json
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("Missing DATABASE_URL. Add it to .env or export it in your shell.")

TIMELINE_EVENTS_PATH = Path(os.getenv("TIMELINE_EVENTS_PATH", "data/timeline_events_seed.json"))

REQUIRED_FIELDS = [
    "timeline_event_id",
    "story_id",
    "origin_iso3",
    "destination_iso3",
    "event_year",
    "event_type",
    "title",
    "summary",
]


def load_events() -> list[dict]:
    if not TIMELINE_EVENTS_PATH.exists():
        raise FileNotFoundError(f"Missing timeline events file: {TIMELINE_EVENTS_PATH}")

    events = json.loads(TIMELINE_EVENTS_PATH.read_text())
    if not isinstance(events, list):
        raise ValueError("timeline_events_seed.json must be a JSON array")

    return events


def validate_event(event: dict) -> None:
    event_id = event.get("timeline_event_id", "<missing-id>")

    for field in REQUIRED_FIELDS:
        if field not in event or event[field] in (None, ""):
            raise ValueError(f"{event_id}: missing required field `{field}`")

    month = event.get("event_month")
    if month is not None and not (1 <= int(month) <= 12):
        raise ValueError(f"{event_id}: event_month must be 1-12")

    day = event.get("event_day")
    if day is not None and not (1 <= int(day) <= 31):
        raise ValueError(f"{event_id}: event_day must be 1-31")


def seed_event(conn: psycopg.Connection, event: dict) -> None:
    validate_event(event)

    with conn.cursor() as cur:
        cur.execute(
            """
            insert into route_timeline_events (
              timeline_event_id,
              story_id,
              origin_iso3,
              destination_iso3,
              event_year,
              event_month,
              event_day,
              event_type,
              title,
              summary,
              direction,
              source_name,
              source_url,
              confidence_score
            )
            values (
              %(timeline_event_id)s,
              %(story_id)s,
              %(origin_iso3)s,
              %(destination_iso3)s,
              %(event_year)s,
              %(event_month)s,
              %(event_day)s,
              %(event_type)s,
              %(title)s,
              %(summary)s,
              %(direction)s,
              %(source_name)s,
              %(source_url)s,
              %(confidence_score)s
            )
            on conflict (timeline_event_id) do update set
              story_id = excluded.story_id,
              origin_iso3 = excluded.origin_iso3,
              destination_iso3 = excluded.destination_iso3,
              event_year = excluded.event_year,
              event_month = excluded.event_month,
              event_day = excluded.event_day,
              event_type = excluded.event_type,
              title = excluded.title,
              summary = excluded.summary,
              direction = excluded.direction,
              source_name = excluded.source_name,
              source_url = excluded.source_url,
              confidence_score = excluded.confidence_score,
              updated_at = now()
            """,
            {
                "timeline_event_id": event["timeline_event_id"],
                "story_id": event["story_id"],
                "origin_iso3": event["origin_iso3"],
                "destination_iso3": event["destination_iso3"],
                "event_year": event["event_year"],
                "event_month": event.get("event_month"),
                "event_day": event.get("event_day"),
                "event_type": event["event_type"],
                "title": event["title"],
                "summary": event["summary"],
                "direction": event.get("direction"),
                "source_name": event.get("source_name"),
                "source_url": event.get("source_url"),
                "confidence_score": event.get("confidence_score", 0.75),
            },
        )


def main() -> None:
    events = load_events()

    with psycopg.connect(DATABASE_URL) as conn:
        for event in events:
            seed_event(conn, event)
        conn.commit()

    print(f"Seeded {len(events)} timeline events from {TIMELINE_EVENTS_PATH}")


if __name__ == "__main__":
    main()
