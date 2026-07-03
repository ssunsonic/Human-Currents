from __future__ import annotations

import json
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("Missing DATABASE_URL. Add it to .env.local or export it in your shell.")

EVENTS_PATH = Path(os.getenv("EVENTS_PATH", "data/events.json"))

def load_events() -> list[dict]:
    if not EVENTS_PATH.exists():
        raise FileNotFoundError(f"Missing events file: {EVENTS_PATH}")
    events = json.loads(EVENTS_PATH.read_text())
    if not isinstance(events, list):
        raise ValueError("data/events.json must be a JSON array")
    return events

def normalize_source(source: str | dict, index: int) -> dict:
    if isinstance(source, str):
        return {
            "source_name": source,
            "source_url": None,
            "source_type": "other",
            "note": None,
            "sort_order": index,
        }

    return {
        "source_name": source.get("source_name") or source.get("name") or "Unknown source",
        "source_url": source.get("source_url") or source.get("url"),
        "source_type": source.get("source_type") or source.get("type") or "other",
        "note": source.get("note"),
        "sort_order": index,
    }

def upsert_event(conn: psycopg.Connection, event: dict) -> None:
    story_id = event.get("story_id") or event["id"]

    with conn.cursor() as cur:
        cur.execute(
            """
            insert into route_stories (
              story_id, origin_iso3, destination_iso3, title,
              period_start, period_end, movement_type, summary,
              confidence_score, status
            )
            values (
              %(story_id)s, %(origin_iso3)s, %(destination_iso3)s, %(title)s,
              %(period_start)s, %(period_end)s, %(movement_type)s, %(summary)s,
              %(confidence_score)s, %(status)s
            )
            on conflict (story_id) do update set
              origin_iso3 = excluded.origin_iso3,
              destination_iso3 = excluded.destination_iso3,
              title = excluded.title,
              period_start = excluded.period_start,
              period_end = excluded.period_end,
              movement_type = excluded.movement_type,
              summary = excluded.summary,
              confidence_score = excluded.confidence_score,
              status = excluded.status,
              updated_at = now()
            """,
            {
                "story_id": story_id,
                "origin_iso3": event["origin_iso3"],
                "destination_iso3": event["destination_iso3"],
                "title": event["title"],
                "period_start": event.get("period_start"),
                "period_end": event.get("period_end"),
                "movement_type": event.get("movement_type"),
                "summary": event["summary"],
                "confidence_score": event.get("confidence_score", 0.75),
                "status": event.get("status", "published"),
            },
        )

        cur.execute("delete from route_story_drivers where story_id = %s", (story_id,))
        for index, driver in enumerate(event.get("drivers", [])):
            cur.execute(
                "insert into route_story_drivers (story_id, driver, sort_order) values (%s, %s, %s)",
                (story_id, driver, index),
            )

        cur.execute("delete from route_story_policy_turning_points where story_id = %s", (story_id,))
        for index, point in enumerate(event.get("policy_turning_points", [])):
            cur.execute(
                """
                insert into route_story_policy_turning_points
                  (story_id, turning_point, sort_order)
                values (%s, %s, %s)
                """,
                (story_id, point, index),
            )

        cur.execute("delete from route_story_sources where story_id = %s", (story_id,))
        for index, raw_source in enumerate(event.get("sources", [])):
            source = normalize_source(raw_source, index)
            cur.execute(
                """
                insert into route_story_sources (
                  story_id, source_name, source_url, source_type, note, sort_order
                )
                values (
                  %(story_id)s, %(source_name)s, %(source_url)s,
                  %(source_type)s, %(note)s, %(sort_order)s
                )
                """,
                {"story_id": story_id, **source},
            )

        for timeline_event in event.get("timeline_events", []):
            timeline_event_id = timeline_event.get("timeline_event_id") or timeline_event.get("id")
            if not timeline_event_id:
                raise ValueError(f"{story_id}: timeline event missing id/timeline_event_id")

            cur.execute(
                """
                insert into route_timeline_events (
                  timeline_event_id, story_id, origin_iso3, destination_iso3,
                  event_year, event_month, event_day, event_type, title, summary,
                  direction, source_name, source_url, confidence_score
                )
                values (
                  %(timeline_event_id)s, %(story_id)s, %(origin_iso3)s,
                  %(destination_iso3)s, %(event_year)s, %(event_month)s,
                  %(event_day)s, %(event_type)s, %(title)s, %(summary)s,
                  %(direction)s, %(source_name)s, %(source_url)s,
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
                    "timeline_event_id": timeline_event_id,
                    "story_id": story_id,
                    "origin_iso3": event["origin_iso3"],
                    "destination_iso3": event["destination_iso3"],
                    "event_year": timeline_event["event_year"],
                    "event_month": timeline_event.get("event_month"),
                    "event_day": timeline_event.get("event_day"),
                    "event_type": timeline_event.get("event_type", "other"),
                    "title": timeline_event["title"],
                    "summary": timeline_event["summary"],
                    "direction": timeline_event.get("direction"),
                    "source_name": timeline_event.get("source_name"),
                    "source_url": timeline_event.get("source_url"),
                    "confidence_score": timeline_event.get("confidence_score", event.get("confidence_score", 0.75)),
                },
            )

def main() -> None:
    events = load_events()

    with psycopg.connect(DATABASE_URL) as conn:
        for event in events:
            upsert_event(conn, event)
        conn.commit()

    print(f"Seeded {len(events)} route stories from {EVENTS_PATH}")

if __name__ == "__main__":
    main()
