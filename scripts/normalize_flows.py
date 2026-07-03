
"""
Normalize migration datasets into one canonical CSV.

Example:
  python scripts/normalize_flows.py \
    --input raw/undesa_long.csv \
    --output data/normalized_flows.csv \
    --source-id undesa_ims_2024 \
    --metric-type stock \
    --origin-col origin_iso3 \
    --destination-col destination_iso3 \
    --year-col year \
    --value-col value
"""

from __future__ import annotations

import argparse
from pathlib import Path
import pandas as pd

REQUIRED_OUTPUT_COLUMNS = [
    "origin_iso3", "destination_iso3", "year", "period_start", "period_end",
    "value", "metric_type", "source_id", "sex", "age_group", "confidence_score",
]


def read_table(path: Path, sheet_name: str | None = None) -> pd.DataFrame:
    suffix = path.suffix.lower()
    if suffix in {".xlsx", ".xls"}:
        return pd.read_excel(path, sheet_name=sheet_name or 0)
    if suffix == ".csv":
        return pd.read_csv(path)
    if suffix == ".parquet":
        return pd.read_parquet(path)
    raise ValueError(f"Unsupported file type: {suffix}")


def normalize(
    df: pd.DataFrame,
    source_id: str,
    metric_type: str,
    origin_col: str,
    destination_col: str,
    year_col: str,
    value_col: str,
    sex_col: str | None = None,
    age_group_col: str | None = None,
    period_start_col: str | None = None,
    period_end_col: str | None = None,
) -> pd.DataFrame:
    missing = [col for col in [origin_col, destination_col, year_col, value_col] if col not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns in raw data: {missing}")

    out = pd.DataFrame()
    out["origin_iso3"] = df[origin_col].astype(str).str.upper().str.strip()
    out["destination_iso3"] = df[destination_col].astype(str).str.upper().str.strip()
    out["year"] = pd.to_numeric(df[year_col], errors="coerce").astype("Int64")
    out["period_start"] = pd.to_numeric(df[period_start_col], errors="coerce").astype("Int64") if period_start_col and period_start_col in df.columns else pd.NA
    out["period_end"] = pd.to_numeric(df[period_end_col], errors="coerce").astype("Int64") if period_end_col and period_end_col in df.columns else pd.NA
    out["value"] = pd.to_numeric(df[value_col], errors="coerce").fillna(0).round().astype("Int64")
    out["metric_type"] = metric_type
    out["source_id"] = source_id
    out["sex"] = df[sex_col].astype(str).str.lower().str.strip() if sex_col and sex_col in df.columns else "all"
    out["age_group"] = df[age_group_col].astype(str).str.strip() if age_group_col and age_group_col in df.columns else "all"
    out["confidence_score"] = pd.NA

    out = out.dropna(subset=["origin_iso3", "destination_iso3", "year"])
    out = out[out["origin_iso3"] != out["destination_iso3"]]
    out = out[out["value"] > 0]
    return out[REQUIRED_OUTPUT_COLUMNS]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", default="data/normalized_flows.csv")
    parser.add_argument("--sheet-name", default=None)
    parser.add_argument("--source-id", required=True)
    parser.add_argument("--metric-type", required=True)
    parser.add_argument("--origin-col", required=True)
    parser.add_argument("--destination-col", required=True)
    parser.add_argument("--year-col", required=True)
    parser.add_argument("--value-col", required=True)
    parser.add_argument("--sex-col", default=None)
    parser.add_argument("--age-group-col", default=None)
    parser.add_argument("--period-start-col", default=None)
    parser.add_argument("--period-end-col", default=None)
    args = parser.parse_args()

    raw = read_table(Path(args.input), args.sheet_name)
    normalized = normalize(
        raw, args.source_id, args.metric_type, args.origin_col, args.destination_col,
        args.year_col, args.value_col, args.sex_col, args.age_group_col,
        args.period_start_col, args.period_end_col,
    )

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        existing = pd.read_csv(output)
        normalized = pd.concat([existing, normalized], ignore_index=True)
        normalized = normalized.drop_duplicates(
            subset=["origin_iso3", "destination_iso3", "year", "metric_type", "source_id", "sex", "age_group"],
            keep="last",
        )

    normalized.to_csv(output, index=False)
    print(f"Wrote {len(normalized):,} rows to {output}")


if __name__ == "__main__":
    main()
