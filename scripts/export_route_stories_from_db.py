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

OUTPUT_PATH = Path(os.getenv("EVENTS_EXPORT_PATH", "data/events.from_db.json"))

def main() -> None:
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                select
                  story_id, origin_iso3, destination_iso3, title, period_start,
                  period_end, movement_type, summary, drivers,
                  policy_turning_points, sources, confidence_score, status
                from route_story_full
                where status = 'published'
                order by origin_iso3, destination_iso3, story_id
                """
            )
            columns = [description.name for description in cur.description]
            rows = [dict(zip(columns, row)) for row in cur.fetchall()]

    events = []
    for row in rows:
        sources = []
        for source in row["sources"]:
            if source.get("source_url"):
                sources.append(source)
            else:
                sources.append(source.get("source_name"))

        events.append({
            "id": row["story_id"],
            "origin_iso3": row["origin_iso3"],
            "destination_iso3": row["destination_iso3"],
            "title": row["title"],
            "period_start": row["period_start"],
            "period_end": row["period_end"],
            "movement_type": row["movement_type"],
            "summary": row["summary"],
            "drivers": row["drivers"],
            "policy_turning_points": row["policy_turning_points"],
            "sources": sources,
            "confidence_score": float(row["confidence_score"]) if row["confidence_score"] is not None else None,
            "status": row["status"],
        })

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(events, indent=2, ensure_ascii=False))
    print(f"Exported {len(events)} route stories to {OUTPUT_PATH}")

if __name__ == "__main__":
    main()
