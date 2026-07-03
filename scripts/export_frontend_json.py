
"""
Export a lightweight JSON file for the Next.js frontend.

Usage:
  python scripts/export_frontend_json.py \
    --input data/normalized_flows.csv \
    --output data/sample_flows.json \
    --metric-type stock \
    --top-n-per-origin-year 25
"""

from __future__ import annotations

import argparse
from pathlib import Path
import json
import pandas as pd


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="data/normalized_flows.csv")
    parser.add_argument("--output", default="data/sample_flows.json")
    parser.add_argument("--metric-type", default="stock")
    parser.add_argument("--top-n-per-origin-year", type=int, default=25)
    args = parser.parse_args()

    df = pd.read_csv(args.input)
    df = df[df["metric_type"] == args.metric_type].copy()
    df = df.sort_values(["origin_iso3", "year", "value"], ascending=[True, True, False])
    df = df.groupby(["origin_iso3", "year"], as_index=False).head(args.top_n_per_origin_year)

    records = []
    for row in df.to_dict(orient="records"):
        records.append({
            "origin_iso3": row["origin_iso3"],
            "destination_iso3": row["destination_iso3"],
            "year": int(row["year"]),
            "value": int(row["value"]),
            "metric_type": row["metric_type"],
            "source": row["source_id"],
        })

    output = Path(args.output)
    output.write_text(json.dumps(records, indent=2))
    print(f"Wrote {len(records):,} records to {output}")


if __name__ == "__main__":
    main()
