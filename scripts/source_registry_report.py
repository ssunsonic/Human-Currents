from __future__ import annotations

import os

import psycopg
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("Missing DATABASE_URL. Add it to .env or export it in your shell.")

def fetch_count(cur, sql: str) -> int:
    cur.execute(sql)
    return cur.fetchone()[0]

def main() -> None:
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            source_count = fetch_count(cur, "select count(*) from source_registry")
            alias_count = fetch_count(cur, "select count(*) from source_aliases")
            story_source_count = fetch_count(cur, "select count(*) from route_story_sources")
            linked_count = fetch_count(cur, "select count(*) from route_story_sources where source_id is not null")

            cur.execute(
                """
                select source_name, count(*) as count
                from route_story_sources
                where source_id is null
                group by source_name
                order by count desc, source_name
                """
            )
            unmatched = cur.fetchall()

    print(f"Sources in registry: {source_count}")
    print(f"Aliases in registry: {alias_count}")
    print(f"Route story source rows: {story_source_count}")
    print(f"Linked route story source rows: {linked_count}")

    if unmatched:
        print("\nUnmatched source names:")
        for source_name, count in unmatched:
            print(f"- {source_name} ({count})")
    else:
        print("\nAll route_story_sources rows are linked.")

if __name__ == "__main__":
    main()
