from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

TIMELINE_EVENTS_PATH = Path("data/timeline_events_seed.json")

ALLOWED_EVENT_TYPES = {
    "policy", "conflict", "labor", "refugee", "colonial",
    "economic", "education", "family", "environmental", "other",
    # Temporary compatibility if your SQL enum has not been expanded yet:
    "political",
}

ALLOWED_DIRECTIONS = {"restrictive", "expansive", "mixed", "context", None}


def main() -> None:
    events = json.loads(TIMELINE_EVENTS_PATH.read_text())

    errors = []
    ids = [event.get("timeline_event_id") for event in events]
    duplicate_ids = [event_id for event_id, count in Counter(ids).items() if count > 1]

    for event_id in duplicate_ids:
        errors.append(f"Duplicate timeline_event_id: {event_id}")

    for event in events:
        event_id = event.get("timeline_event_id", "<missing-id>")

        for field in ["timeline_event_id", "story_id", "origin_iso3", "destination_iso3", "event_year", "event_type", "title", "summary"]:
            if not event.get(field):
                errors.append(f"{event_id}: missing required field `{field}`")

        if event.get("event_type") not in ALLOWED_EVENT_TYPES:
            errors.append(f"{event_id}: invalid event_type `{event.get('event_type')}`")

        if event.get("direction") not in ALLOWED_DIRECTIONS:
            errors.append(f"{event_id}: invalid direction `{event.get('direction')}`")

        score = event.get("confidence_score")
        if score is not None and not (0 <= float(score) <= 1):
            errors.append(f"{event_id}: confidence_score must be between 0 and 1")

    print(f"Checked {len(events)} timeline events.")

    if errors:
        print("Errors:")
        for error in errors:
            print(f"- {error}")
        raise SystemExit(1)

    print("Validation passed.")


if __name__ == "__main__":
    main()
