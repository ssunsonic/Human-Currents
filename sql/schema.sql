-- Human Currents data model
-- Designed for Supabase/Postgres, Neon, or local PostgreSQL.

create table if not exists countries (
  iso3 text primary key,
  iso2 text,
  name text not null,
  region text,
  subregion text,
  latitude double precision not null,
  longitude double precision not null
);

create table if not exists migration_sources (
  source_id text primary key,
  name text not null,
  publisher text,
  url text,
  notes text
);

create table if not exists migration_flow_observations (
  id bigserial primary key,
  origin_iso3 text not null references countries(iso3),
  destination_iso3 text not null references countries(iso3),
  year integer not null,
  period_start integer,
  period_end integer,
  value bigint not null check (value >= 0),
  metric_type text not null check (
    metric_type in (
      'stock',
      'estimated_5yr_flow',
      'refugee_stock',
      'asylum_applications',
      'oecd_annual_inflow',
      'oecd_annual_outflow'
    )
  ),
  source_id text references migration_sources(source_id),
  sex text default 'all',
  age_group text default 'all',
  confidence_score numeric(4,3),
  created_at timestamptz default now(),
  unique (
    origin_iso3,
    destination_iso3,
    year,
    metric_type,
    source_id,
    sex,
    age_group
  )
);

create table if not exists migration_route_stories (
  story_id text primary key,
  origin_iso3 text not null references countries(iso3),
  destination_iso3 text not null references countries(iso3),
  title text not null,
  period_start integer,
  period_end integer,
  movement_type text,
  summary text not null,
  drivers jsonb not null default '[]'::jsonb,
  policy_turning_points jsonb not null default '[]'::jsonb,
  confidence_score numeric(4,3) default 0.75,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists migration_story_sources (
  id bigserial primary key,
  story_id text not null references migration_route_stories(story_id) on delete cascade,
  source_name text not null,
  url text,
  note text
);

create index if not exists idx_flows_origin_year
  on migration_flow_observations(origin_iso3, year, metric_type);

create index if not exists idx_flows_destination_year
  on migration_flow_observations(destination_iso3, year, metric_type);

create index if not exists idx_flows_route
  on migration_flow_observations(origin_iso3, destination_iso3);

create index if not exists idx_stories_route
  on migration_route_stories(origin_iso3, destination_iso3);
