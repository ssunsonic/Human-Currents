from __future__ import annotations

import json
from pathlib import Path

BASE_EVENTS_PATH = Path("data/events.json")
ADD_EVENTS_PATH = Path("data/events_add_10.json")
OUTPUT_PATH = Path("data/events.json")

def load(path: Path):
    if not path.exists():
        raise FileNotFoundError(f"Missing file: {path}")
    return json.loads(path.read_text())

def main() -> None:
    base_events = load(BASE_EVENTS_PATH)
    add_events = load(ADD_EVENTS_PATH)

    by_id = {event["id"]: event for event in base_events}

    added = 0
    replaced = 0

    for event in add_events:
        if event["id"] in by_id:
            replaced += 1
        else:
            added += 1
        by_id[event["id"]] = event

    merged = list(by_id.values())
    merged = sorted(merged, key=lambda event: (event["origin_iso3"], event["destination_iso3"], event["id"]))

    OUTPUT_PATH.write_text(json.dumps(merged, indent=2, ensure_ascii=False))

    print(f"Base events: {len(base_events)}")
    print(f"Addon events: {len(add_events)}")
    print(f"Added: {added}")
    print(f"Replaced: {replaced}")
    print(f"Total merged events: {len(merged)}")
    print(f"Wrote: {OUTPUT_PATH}")

if __name__ == "__main__":
    main()
