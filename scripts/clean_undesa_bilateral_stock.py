"""
Clean UN DESA International Migrant Stock 2024 bilateral workbook.

This is the source-specific parser for:
  undesa_pd_2024_ims_stock_by_sex_destination_and_origin.xlsx

It converts the raw UN DESA workbook into:

  data/processed/undesa_bilateral_stock_all_sexes_long.csv
  data/processed/undesa_bilateral_stock_by_sex_long.csv
  data/sample_flows.json
  data/countries.json

Usage:

  python scripts/clean_undesa_bilateral_stock.py \
    --input data/raw/undesa_pd_2024_ims_stock_by_sex_destination_and_origin.xlsx \
    --processed-dir data/processed \
    --app-dir data \
    --top-n 25

Notes:
- UN DESA uses M49 numeric country/area codes.
- This script converts M49 numeric codes to ISO3 using pycountry.
- It removes aggregate regions automatically because they do not map to ISO3 countries/areas.
- The frontend JSON is intentionally trimmed to top-N routes per origin-year.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import pandas as pd
import pycountry

try:
    from countryinfo import CountryInfo
except Exception:  # pragma: no cover
    CountryInfo = None


YEARS = [1990, 1995, 2000, 2005, 2010, 2015, 2020, 2024]
SOURCE_ID = "undesa_ims_2024"
METRIC_TYPE = "stock"

BASE_COLUMNS = [
    "index",
    "destination_name",
    "coverage",
    "data_type",
    "destination_m49",
    "origin_name",
    "origin_m49",
]

SPECIAL_COORDS: dict[str, tuple[float, float]] = {
    "HKG": (22.3193, 114.1694),
    "MAC": (22.1987, 113.5439),
    "TWN": (23.6978, 120.9605),
    "PSE": (31.9522, 35.2332),
    "PRI": (18.2208, -66.5901),
    "GUM": (13.4443, 144.7937),
    "VIR": (18.3358, -64.8963),
    "AIA": (18.2206, -63.0686),
    "BMU": (32.3078, -64.7505),
    "CYM": (19.3133, -81.2546),
    "CUW": (12.1696, -68.9900),
    "ABW": (12.5211, -69.9683),
    "SXM": (18.0425, -63.0548),
    "XKX": (42.6026, 20.9030),
}


def m49_to_iso3(code: Any) -> str | None:
    """Convert UN M49 numeric code to ISO3.

    Example:
      156 -> CHN
      840 -> USA
      356 -> IND
    """
    try:
        if pd.isna(code):
            return None

        numeric = str(int(float(code))).zfill(3)
        country = pycountry.countries.get(numeric=numeric)

        if country:
            return country.alpha_3

        return None
    except Exception:
        return None


def clean_name(value: Any) -> str:
    if pd.isna(value):
        return ""
    return str(value).replace("\xa0", " ").strip()


def get_country_name(iso3: str, fallback: str | None = None) -> str:
    country = pycountry.countries.get(alpha_3=iso3)
    if country:
        return getattr(country, "common_name", None) or country.name
    return fallback or iso3


def load_existing_countries(path: Path) -> dict[str, dict[str, Any]]:
    if not path.exists():
        return {}

    try:
        records = json.loads(path.read_text())
    except Exception:
        return {}

    existing: dict[str, dict[str, Any]] = {}

    for record in records:
        iso3 = record.get("iso3")
        if not iso3:
            continue

        existing[iso3] = record

    return existing


def lat_lng_from_countryinfo(iso3: str) -> tuple[float | None, float | None]:
    if CountryInfo is None:
        return None, None

    country = pycountry.countries.get(alpha_3=iso3)
    if not country:
        return None, None

    candidate_names = [
        getattr(country, "common_name", None),
        getattr(country, "official_name", None),
        country.name,
        getattr(country, "alpha_2", None),
    ]

    for name in candidate_names:
        if not name:
            continue

        try:
            info = CountryInfo(name).info()
            latlng = info.get("latlng")
            if isinstance(latlng, list) and len(latlng) == 2:
                return float(latlng[0]), float(latlng[1])
        except Exception:
            continue

    return None, None


def build_country_records(
    all_sexes: pd.DataFrame,
    existing_countries_path: Path,
) -> list[dict[str, Any]]:
    existing = load_existing_countries(existing_countries_path)

    origin_names = (
        all_sexes[["origin_iso3", "origin_name"]]
        .rename(columns={"origin_iso3": "iso3", "origin_name": "name"})
    )
    destination_names = (
        all_sexes[["destination_iso3", "destination_name"]]
        .rename(columns={"destination_iso3": "iso3", "destination_name": "name"})
    )

    country_names = pd.concat([origin_names, destination_names], ignore_index=True)
    country_names = country_names.dropna(subset=["iso3"]).drop_duplicates("iso3")

    records: list[dict[str, Any]] = []

    for row in country_names.to_dict("records"):
        iso3 = row["iso3"]
        fallback_name = clean_name(row.get("name"))
        name = get_country_name(iso3, fallback_name)

        existing_record = existing.get(iso3)

        if existing_record:
            latitude = existing_record.get("latitude")
            longitude = existing_record.get("longitude")
            name = existing_record.get("name") or name
        elif iso3 in SPECIAL_COORDS:
            latitude, longitude = SPECIAL_COORDS[iso3]
        else:
            latitude, longitude = lat_lng_from_countryinfo(iso3)

        if latitude is None or longitude is None:
            # Keep the record so joins still work, but make missing coordinates obvious.
            latitude = 0.0
            longitude = 0.0

        records.append(
            {
                "iso3": iso3,
                "name": name,
                "latitude": float(latitude),
                "longitude": float(longitude),
            }
        )

    records.sort(key=lambda item: item["name"])
    return records


def read_undesa_table(input_path: Path, sheet_name: str) -> pd.DataFrame:
    raw = pd.read_excel(input_path, sheet_name=sheet_name, header=None)

    # The UN DESA workbook has metadata/header rows before the actual body.
    # In the 2024 bilateral workbook, the data begins at Excel row 12, i.e. zero-index 11.
    data = raw.iloc[11:].copy()

    expected_columns = (
        BASE_COLUMNS
        + [f"all_{year}" for year in YEARS]
        + [f"male_{year}" for year in YEARS]
        + [f"female_{year}" for year in YEARS]
    )

    if data.shape[1] < len(expected_columns):
        raise ValueError(
            f"Expected at least {len(expected_columns)} columns, found {data.shape[1]}. "
            "The workbook layout may have changed."
        )

    data = data.iloc[:, : len(expected_columns)]
    data.columns = expected_columns

    data["destination_name"] = data["destination_name"].map(clean_name)
    data["origin_name"] = data["origin_name"].map(clean_name)

    data["destination_iso3"] = data["destination_m49"].map(m49_to_iso3)
    data["origin_iso3"] = data["origin_m49"].map(m49_to_iso3)

    # Drop aggregate regions/income groups because they do not map to ISO3.
    data = data.dropna(subset=["destination_iso3", "origin_iso3"])

    # Route map should not display same-origin/destination records.
    data = data[data["destination_iso3"] != data["origin_iso3"]]

    return data


def melt_sex(data: pd.DataFrame, sex: str) -> pd.DataFrame:
    value_columns = [f"{sex}_{year}" for year in YEARS]

    long = data.melt(
        id_vars=[
            "destination_name",
            "destination_iso3",
            "origin_name",
            "origin_iso3",
        ],
        value_vars=value_columns,
        var_name="year_key",
        value_name="value",
    )

    long["year"] = (
        long["year_key"]
        .astype(str)
        .str.extract(r"(\d{4})", expand=False)
        .astype(int)
    )

    long["value"] = pd.to_numeric(long["value"], errors="coerce").fillna(0).round().astype(int)
    long = long[long["value"] > 0]

    long["metric_type"] = METRIC_TYPE
    long["source"] = SOURCE_ID
    long["source_id"] = SOURCE_ID
    long["sex"] = sex
    long["age_group"] = "all"
    long["period_start"] = pd.NA
    long["period_end"] = pd.NA
    long["confidence_score"] = pd.NA

    return long[
        [
            "origin_iso3",
            "origin_name",
            "destination_iso3",
            "destination_name",
            "year",
            "period_start",
            "period_end",
            "value",
            "metric_type",
            "source",
            "source_id",
            "sex",
            "age_group",
            "confidence_score",
        ]
    ]


def export_frontend_json(
    all_sexes: pd.DataFrame,
    countries: list[dict[str, Any]],
    app_dir: Path,
    top_n: int,
) -> None:
    app_dir.mkdir(parents=True, exist_ok=True)

    country_lookup = {country["iso3"]: country for country in countries}

    filtered = all_sexes[all_sexes["sex"] == "all"].copy()

    filtered = filtered.sort_values(
        ["origin_iso3", "year", "value"],
        ascending=[True, True, False],
    )

    filtered = (
        filtered.groupby(["origin_iso3", "year"], as_index=False, group_keys=False)
        .head(top_n)
        .copy()
    )

    records: list[dict[str, Any]] = []

    for row in filtered.to_dict("records"):
        origin = country_lookup.get(row["origin_iso3"], {})
        destination = country_lookup.get(row["destination_iso3"], {})

        records.append(
            {
                "origin_iso3": row["origin_iso3"],
                "origin_name": origin.get("name") or row.get("origin_name"),
                "destination_iso3": row["destination_iso3"],
                "destination_name": destination.get("name") or row.get("destination_name"),
                "year": int(row["year"]),
                "value": int(row["value"]),
                "metric_type": row["metric_type"],
                "source": row["source"],
            }
        )

    (app_dir / "sample_flows.json").write_text(
        json.dumps(records, indent=2, ensure_ascii=False)
    )

    (app_dir / "countries.json").write_text(
        json.dumps(countries, indent=2, ensure_ascii=False)
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        required=True,
        help="Path to UN DESA bilateral stock workbook.",
    )
    parser.add_argument(
        "--sheet-name",
        default="Table 1",
        help="Workbook sheet to parse. Default: Table 1.",
    )
    parser.add_argument(
        "--processed-dir",
        default="data/processed",
        help="Directory for normalized CSV outputs.",
    )
    parser.add_argument(
        "--app-dir",
        default="data",
        help="Directory for frontend JSON outputs.",
    )
    parser.add_argument(
        "--top-n",
        type=int,
        default=25,
        help="Top destination routes per origin-year to export to sample_flows.json.",
    )
    parser.add_argument(
        "--existing-countries",
        default="data/countries.json",
        help="Existing countries.json to reuse coordinates from when available.",
    )
    args = parser.parse_args()

    input_path = Path(args.input)
    processed_dir = Path(args.processed_dir)
    app_dir = Path(args.app_dir)

    processed_dir.mkdir(parents=True, exist_ok=True)
    app_dir.mkdir(parents=True, exist_ok=True)

    data = read_undesa_table(input_path, args.sheet_name)

    all_sexes = melt_sex(data, "all")
    male = melt_sex(data, "male")
    female = melt_sex(data, "female")

    by_sex = pd.concat([all_sexes, male, female], ignore_index=True)

    all_sexes_path = processed_dir / "undesa_bilateral_stock_all_sexes_long.csv"
    by_sex_path = processed_dir / "undesa_bilateral_stock_by_sex_long.csv"

    all_sexes.to_csv(all_sexes_path, index=False)
    by_sex.to_csv(by_sex_path, index=False)

    countries = build_country_records(
        all_sexes=all_sexes,
        existing_countries_path=Path(args.existing_countries),
    )

    export_frontend_json(
        all_sexes=all_sexes,
        countries=countries,
        app_dir=app_dir,
        top_n=args.top_n,
    )

    print(f"All-sexes normalized route rows: {len(all_sexes):,}")
    print(f"By-sex normalized route rows: {len(by_sex):,}")
    print(f"Countries with coordinates: {len(countries):,}")
    print(f"Wrote: {all_sexes_path}")
    print(f"Wrote: {by_sex_path}")
    print(f"Wrote: {app_dir / 'sample_flows.json'}")
    print(f"Wrote: {app_dir / 'countries.json'}")


if __name__ == "__main__":
    main()
