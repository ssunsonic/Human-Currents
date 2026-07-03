
"""
Load normalized Human Currents data into PostgreSQL.

Required:
  export DATABASE_URL='postgresql://user:password@host:5432/dbname'
  pip install -r scripts/requirements.txt
  psql "$DATABASE_URL" -f sql/schema.sql
  python scripts/seed_postgres.py
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import pandas as pd
import psycopg
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("Missing DATABASE_URL environment variable.")

ROOT = Path(__file__).resolve().parents[1]
COUNTRIES_PATH = ROOT / "data" / "countries.json"
FLOWS_PATH = ROOT / "data" / "normalized_flows.csv"
EVENTS_PATH = ROOT / "data" / "events.json"

SOURCES = [
    {"source_id": "undesa_ims_2024", "name": "International Migrant Stock 2024", "publisher": "United Nations DESA Population Division", "url": "https://www.un.org/development/desa/pd/content/international-migrant-stock", "notes": "Bilateral international migrant stock by origin and destination, 1990-2024."},
    {"source_id": "world_bank_gbmd", "name": "Global Bilateral Migration Database", "publisher": "World Bank", "url": "https://databank.worldbank.org/source/global-bilateral-migration", "notes": "Historical bilateral migrant stock matrices, 1960-2000."},
    {"source_id": "unhcr_rdf", "name": "Refugee Data Finder", "publisher": "UNHCR", "url": "https://www.unhcr.org/refugee-statistics", "notes": "Forced displacement population data by origin, asylum country, and year."},
    {"source_id": "oecd_imd", "name": "International Migration Database", "publisher": "OECD", "url": "https://www.oecd.org/en/data/datasets/overview-data-on-migration-flows-and-migrant-populations.html", "notes": "Annual migration flows and migrant population stocks for OECD countries."},
]


def upsert_sources(conn: psycopg.Connection) -> None:
    with conn.cursor() as cur:
        for source in SOURCES:
            cur.execute(
                """
                insert into migration_sources (source_id, name, publisher, url, notes)
                values (%(source_id)s, %(name)s, %(publisher)s, %(url)s, %(notes)s)
                on conflict (source_id) do update set
                  name = excluded.name, publisher = excluded.publisher,
                  url = excluded.url, notes = excluded.notes
                """, source)


def upsert_countries(conn: psycopg.Connection) -> None:
    if not COUNTRIES_PATH.exists():
        print(f"Skipping countries; missing {COUNTRIES_PATH}")
        return
    countries = json.loads(COUNTRIES_PATH.read_text())
    with conn.cursor() as cur:
        for country in countries:
            cur.execute(
                """
                insert into countries (iso3, iso2, name, region, subregion, latitude, longitude)
                values (%(iso3)s, %(iso2)s, %(name)s, %(region)s, %(subregion)s, %(latitude)s, %(longitude)s)
                on conflict (iso3) do update set
                  iso2 = excluded.iso2, name = excluded.name, region = excluded.region,
                  subregion = excluded.subregion, latitude = excluded.latitude,
                  longitude = excluded.longitude
                """,
                {"iso3": country["iso3"], "iso2": country.get("iso2"), "name": country["name"], "region": country.get("region"), "subregion": country.get("subregion"), "latitude": country["latitude"], "longitude": country["longitude"]},
            )


def none_if_nan(value):
    return None if pd.isna(value) else value


def upsert_flows(conn: psycopg.Connection) -> None:
    if not FLOWS_PATH.exists():
        print(f"Skipping flows; missing {FLOWS_PATH}")
        return
    df = pd.read_csv(FLOWS_PATH)
    with conn.cursor() as cur:
        for raw_row in df.to_dict(orient="records"):
            row = {k: none_if_nan(v) for k, v in raw_row.items()}
            cur.execute(
                """
                insert into migration_flow_observations (
                  origin_iso3, destination_iso3, year, period_start, period_end,
                  value, metric_type, source_id, sex, age_group, confidence_score
                )
                values (
                  %(origin_iso3)s, %(destination_iso3)s, %(year)s, %(period_start)s,
                  %(period_end)s, %(value)s, %(metric_type)s, %(source_id)s,
                  %(sex)s, %(age_group)s, %(confidence_score)s
                )
                on conflict (origin_iso3, destination_iso3, year, metric_type, source_id, sex, age_group)
                do update set value = excluded.value, period_start = excluded.period_start,
                  period_end = excluded.period_end, confidence_score = excluded.confidence_score
                """, row)


def upsert_stories(conn: psycopg.Connection) -> None:
    if not EVENTS_PATH.exists():
        print(f"Skipping stories; missing {EVENTS_PATH}")
        return
    stories = json.loads(EVENTS_PATH.read_text())
    with conn.cursor() as cur:
        for story in stories:
            story_id = story.get("id") or story.get("story_id")
            cur.execute(
                """
                insert into migration_route_stories (
                  story_id, origin_iso3, destination_iso3, title, period_start, period_end,
                  movement_type, summary, drivers, policy_turning_points, confidence_score
                )
                values (
                  %(story_id)s, %(origin_iso3)s, %(destination_iso3)s, %(title)s,
                  %(period_start)s, %(period_end)s, %(movement_type)s, %(summary)s,
                  %(drivers)s::jsonb, %(policy_turning_points)s::jsonb, %(confidence_score)s
                )
                on conflict (story_id) do update set
                  title = excluded.title, period_start = excluded.period_start,
                  period_end = excluded.period_end, movement_type = excluded.movement_type,
                  summary = excluded.summary, drivers = excluded.drivers,
                  policy_turning_points = excluded.policy_turning_points,
                  confidence_score = excluded.confidence_score, updated_at = now()
                """,
                {"story_id": story_id, "origin_iso3": story["origin_iso3"], "destination_iso3": story["destination_iso3"], "title": story["title"], "period_start": story.get("period_start"), "period_end": story.get("period_end"), "movement_type": story.get("movement_type"), "summary": story["summary"], "drivers": json.dumps(story.get("drivers", [])), "policy_turning_points": json.dumps(story.get("policy_turning_points", [])), "confidence_score": story.get("confidence_score", 0.75)},
            )


def main() -> None:
    with psycopg.connect(DATABASE_URL) as conn:
        upsert_sources(conn); upsert_countries(conn); upsert_flows(conn); upsert_stories(conn); conn.commit()
    print("Seed complete.")

if __name__ == "__main__": main()
