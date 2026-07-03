# Human Currents event storage layer

This package moves the route-story layer from static `data/events.json` into PostgreSQL/Supabase.

## Files

```text
sql/001_event_storage.sql
scripts/seed_route_stories.py
scripts/export_route_stories_from_db.py
scripts/requirements.txt
lib/supabaseServer.ts
lib/routeStoryTypes.ts
lib/routeStoryApi.ts
app/api/route-story/route.ts
app/api/route-stories/route.ts
```

## Phase 1: Copy files

Copy this package into your app root.

## Phase 2: Create the DB tables

Run this SQL in Supabase SQL Editor, or with psql:

```bash
psql "$DATABASE_URL" -f sql/001_event_storage.sql
```

## Phase 3: Seed from your current JSON

Install Python dependencies:

```bash
pip install -r scripts/requirements.txt
```

Set your DB URL:

```bash
export DATABASE_URL="postgresql://postgres:password@host:5432/postgres"
```

Seed:

```bash
python scripts/seed_route_stories.py
```

By default, it reads:

```text
data/events.json
```

## Phase 4: Add Next/Supabase env vars

Install Supabase JS:

```bash
npm install @supabase/supabase-js
```

Add to `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

## Phase 5: Test API routes

Start your app:

```bash
npm run dev
```

Open:

```text
http://localhost:3000/api/route-story?origin=CHN&destination=USA
http://localhost:3000/api/route-stories?origin=CHN
```

## UI migration path

Today:

```text
data/events.json → lib/migrationData.ts → component
```

Next:

```text
Supabase → /api/route-story → selected route panel
```

Do the UI switch only after the API returns the story correctly.
