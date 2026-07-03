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

SOURCES_PATH = Path(os.getenv("SOURCES_PATH", "data/sources.json"))

def load_sources() -> list[dict]:
    if not SOURCES_PATH.exists():
        raise FileNotFoundError(f"Missing file: {SOURCES_PATH}")

    sources = json.loads(SOURCES_PATH.read_text())
    if not isinstance(sources, list):
        raise ValueError("data/sources.json must be a JSON array")
    return sources

def unique_aliases(source: dict) -> list[str]:
    raw_aliases = [source.get("name"), source.get("publisher")] + (source.get("aliases") or [])
    seen = set()
    aliases = []

    for alias in raw_aliases:
        if not alias:
            continue
        cleaned = str(alias).strip()
        key = cleaned.lower()
        if cleaned and key not in seen:
            seen.add(key)
            aliases.append(cleaned)

    return aliases

def seed_source(conn: psycopg.Connection, source: dict) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            insert into source_registry (
              source_id, name, publisher, url, source_type,
              description, reliability_score, accessed_at
            )
            values (
              %(source_id)s, %(name)s, %(publisher)s, %(url)s, %(source_type)s,
              %(description)s, %(reliability_score)s, %(accessed_at)s
            )
            on conflict (source_id) do update set
              name = excluded.name,
              publisher = excluded.publisher,
              url = excluded.url,
              source_type = excluded.source_type,
              description = excluded.description,
              reliability_score = excluded.reliability_score,
              accessed_at = excluded.accessed_at,
              updated_at = now()
            """,
            {
                "source_id": source["source_id"],
                "name": source["name"],
                "publisher": source["publisher"],
                "url": source["url"],
                "source_type": source["source_type"],
                "description": source.get("description"),
                "reliability_score": source.get("reliability_score"),
                "accessed_at": source.get("accessed_at"),
            },
        )

        cur.execute("delete from source_aliases where source_id = %s", (source["source_id"],))

        for alias in unique_aliases(source):
            cur.execute(
                """
                insert into source_aliases (source_id, alias)
                values (%s, %s)
                on conflict (lower(alias)) do update set
                  source_id = excluded.source_id,
                  alias = excluded.alias
                """,
                (source["source_id"], alias),
            )

def backfill_route_story_sources(conn: psycopg.Connection) -> int:
    with conn.cursor() as cur:
        cur.execute(
            """
            update route_story_sources rss
            set source_id = sa.source_id
            from source_aliases sa
            where lower(trim(rss.source_name)) = lower(trim(sa.alias))
              and (rss.source_id is null or rss.source_id <> sa.source_id)
            """
        )
        return cur.rowcount or 0

def main() -> None:
    sources = load_sources()

    with psycopg.connect(DATABASE_URL) as conn:
        for source in sources:
            seed_source(conn, source)

        linked_count = backfill_route_story_sources(conn)
        conn.commit()

    print(f"Seeded {len(sources)} sources from {SOURCES_PATH}")
    print(f"Linked {linked_count} existing route_story_sources rows to source_id")

if __name__ == "__main__":
    main()
