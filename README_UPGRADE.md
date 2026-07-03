# Human Currents data + 2D map upgrade

## Replace the 3D globe with a readable 2D map

Copy these files into your project:

```text
components/MigrationMap2D.tsx
app/page.tsx
```

This changes:
- Mapbox projection from `globe` to `mercator`
- deck.gl layer from `ArcLayer` to `LineLayer`
- rotation disabled via `controller={{ dragRotate: false }}`
- routes appear flat and readable without flying off-screen

## Add the data model

Run the SQL in:

```text
sql/schema.sql
```

## Normalize raw datasets

```bash
pip install -r scripts/requirements.txt
python scripts/normalize_flows.py   --input raw/undesa_long.csv   --output data/normalized_flows.csv   --source-id undesa_ims_2024   --metric-type stock   --origin-col origin_iso3   --destination-col destination_iso3   --year-col year   --value-col value
```

## Export frontend JSON for current static MVP

```bash
python scripts/export_frontend_json.py   --input data/normalized_flows.csv   --output data/sample_flows.json   --metric-type stock   --top-n-per-origin-year 25
```

## Load into Postgres/Supabase later

```bash
export DATABASE_URL='postgresql://user:password@host:5432/dbname'
psql "$DATABASE_URL" -f sql/schema.sql
python scripts/seed_postgres.py
```
