from __future__ import annotations

import json
from pathlib import Path

EVENTS_PATH = Path("data/events.json")
FLOWS_PATH = Path("data/sample_flows.json")
COUNTRIES_PATH = Path("data/countries.json")

REQUIRED_EVENT_FIELDS = [
    "id", "origin_iso3", "destination_iso3", "title", "period_start",
    "period_end", "movement_type", "summary", "drivers",
    "policy_turning_points", "sources", "confidence_score",
]

def load_json(path: Path):
    if not path.exists():
        raise FileNotFoundError(f"Missing file: {path}")
    return json.loads(path.read_text())

def main() -> None:
    events = load_json(EVENTS_PATH)
    flows = load_json(FLOWS_PATH)
    countries = load_json(COUNTRIES_PATH)

    country_codes = {country["iso3"] for country in countries}
    route_pairs = {(flow["origin_iso3"], flow["destination_iso3"]) for flow in flows}

    errors = []
    warnings = []
    seen_ids = set()

    for event in events:
        event_id = event.get("id", "<missing-id>")

        if event_id in seen_ids:
            errors.append(f"Duplicate event id: {event_id}")
        seen_ids.add(event_id)

        for field in REQUIRED_EVENT_FIELDS:
            if field not in event:
                errors.append(f"{event_id}: missing required field `{field}`")

        origin = event.get("origin_iso3")
        destination = event.get("destination_iso3")

        if origin not in country_codes:
            errors.append(f"{event_id}: origin_iso3 `{origin}` not found in countries.json")

        if destination not in country_codes:
            errors.append(f"{event_id}: destination_iso3 `{destination}` not found in countries.json")

        if origin and destination and (origin, destination) not in route_pairs:
            warnings.append(
                f"{event_id}: route {origin} → {destination} is not in sample_flows.json. "
                "This may be okay if the route exists in the full normalized CSV but was trimmed from frontend JSON."
            )

        if not isinstance(event.get("drivers"), list) or len(event.get("drivers", [])) < 2:
            errors.append(f"{event_id}: drivers should be a list with at least 2 items")

        if not isinstance(event.get("sources"), list) or len(event.get("sources", [])) < 2:
            errors.append(f"{event_id}: sources should be a list with at least 2 items")

        score = event.get("confidence_score")
        if not isinstance(score, (int, float)) or not (0 <= score <= 1):
            errors.append(f"{event_id}: confidence_score must be a number between 0 and 1")

    print(f"Checked {len(events)} events.")
    print(f"Errors: {len(errors)}")
    print(f"Warnings: {len(warnings)}")

    if errors:
        print("\nERRORS")
        for error in errors:
            print(f"- {error}")

    if warnings:
        print("\nWARNINGS")
        for warning in warnings:
            print(f"- {warning}")

    if errors:
        raise SystemExit(1)

    print("\nValidation passed.")

if __name__ == "__main__":
    main()
