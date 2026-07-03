from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import urlparse

SOURCES_PATH = Path("data/sources.json")
REQUIRED_FIELDS = [
    "source_id", "name", "publisher", "url", "source_type",
    "description", "reliability_score", "accessed_at",
]
VALID_SOURCE_TYPES = {"primary", "secondary", "dataset", "academic", "official", "other"}

def is_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)

def main() -> None:
    if not SOURCES_PATH.exists():
        raise FileNotFoundError(f"Missing file: {SOURCES_PATH}")

    sources = json.loads(SOURCES_PATH.read_text())
    if not isinstance(sources, list):
        raise ValueError("data/sources.json must be a JSON array")

    errors = []
    warnings = []
    seen_ids = set()
    seen_aliases = {}

    for source in sources:
        source_id = source.get("source_id", "<missing-source-id>")

        if source_id in seen_ids:
            errors.append(f"Duplicate source_id: {source_id}")
        seen_ids.add(source_id)

        for field in REQUIRED_FIELDS:
            if field not in source:
                errors.append(f"{source_id}: missing required field `{field}`")

        if source.get("url") and not is_url(source["url"]):
            errors.append(f"{source_id}: invalid URL `{source['url']}`")

        if source.get("source_type") not in VALID_SOURCE_TYPES:
            errors.append(f"{source_id}: invalid source_type `{source.get('source_type')}`")

        score = source.get("reliability_score")
        if not isinstance(score, (int, float)) or not 0 <= score <= 1:
            errors.append(f"{source_id}: reliability_score must be between 0 and 1")

        aliases = [source.get("name"), source.get("publisher")] + (source.get("aliases") or [])
        for alias in aliases:
            if not alias:
                continue
            key = str(alias).strip().lower()
            if key in seen_aliases and seen_aliases[key] != source_id:
                warnings.append(
                    f"Alias `{alias}` appears under both {seen_aliases[key]} and {source_id}"
                )
            seen_aliases[key] = source_id

    print(f"Checked {len(sources)} sources.")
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
