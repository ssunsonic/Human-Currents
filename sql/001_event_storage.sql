-- Human Currents event/story storage layer
-- Target: PostgreSQL / Supabase

create table if not exists route_stories (
  story_id text primary key,
  origin_iso3 text not null,
  destination_iso3 text not null,
  title text not null,
  period_start integer,
  period_end integer,
  movement_type text,
  summary text not null,
  confidence_score numeric(4,3) default 0.75 check (
    confidence_score is null or (confidence_score >= 0 and confidence_score <= 1)
  ),
  status text not null default 'published' check (
    status in ('draft', 'published', 'archived')
  ),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (origin_iso3, destination_iso3, story_id)
);

create table if not exists route_story_drivers (
  id bigserial primary key,
  story_id text not null references route_stories(story_id) on delete cascade,
  driver text not null,
  sort_order integer not null default 0
);

create table if not exists route_story_policy_turning_points (
  id bigserial primary key,
  story_id text not null references route_stories(story_id) on delete cascade,
  turning_point text not null,
  sort_order integer not null default 0
);

create table if not exists route_story_sources (
  id bigserial primary key,
  story_id text not null references route_stories(story_id) on delete cascade,
  source_name text not null,
  source_url text,
  source_type text default 'secondary' check (
    source_type in ('primary', 'secondary', 'dataset', 'academic', 'official', 'other')
  ),
  note text,
  sort_order integer not null default 0
);

create table if not exists route_timeline_events (
  timeline_event_id text primary key,
  story_id text references route_stories(story_id) on delete cascade,
  origin_iso3 text not null,
  destination_iso3 text not null,
  event_year integer not null,
  event_month integer check (event_month is null or (event_month >= 1 and event_month <= 12)),
  event_day integer check (event_day is null or (event_day >= 1 and event_day <= 31)),
  event_type text not null check (
    event_type in (
      'policy', 'conflict', 'labor', 'refugee', 'colonial',
      'economic', 'education', 'family', 'environmental', 'other'
    )
  ),
  title text not null,
  summary text not null,
  direction text check (
    direction is null or direction in ('restrictive', 'expansive', 'mixed', 'context')
  ),
  source_name text,
  source_url text,
  confidence_score numeric(4,3) default 0.75 check (
    confidence_score is null or (confidence_score >= 0 and confidence_score <= 1)
  ),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_route_stories_route
  on route_stories(origin_iso3, destination_iso3);

create index if not exists idx_route_stories_status
  on route_stories(status);

create index if not exists idx_route_timeline_events_route_year
  on route_timeline_events(origin_iso3, destination_iso3, event_year);

create index if not exists idx_route_story_sources_story_id
  on route_story_sources(story_id);

create index if not exists idx_route_story_drivers_story_id
  on route_story_drivers(story_id);

create index if not exists idx_route_story_turning_points_story_id
  on route_story_policy_turning_points(story_id);

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_route_stories_updated_at on route_stories;
create trigger trg_route_stories_updated_at
before update on route_stories
for each row execute function set_updated_at();

drop trigger if exists trg_route_timeline_events_updated_at on route_timeline_events;
create trigger trg_route_timeline_events_updated_at
before update on route_timeline_events
for each row execute function set_updated_at();

create or replace view route_story_full as
select
  s.story_id as id,
  s.story_id,
  s.origin_iso3,
  s.destination_iso3,
  s.title,
  s.period_start,
  s.period_end,
  s.movement_type,
  s.summary,
  s.confidence_score,
  s.status,
  coalesce(
    (
      select jsonb_agg(d.driver order by d.sort_order, d.id)
      from route_story_drivers d
      where d.story_id = s.story_id
    ),
    '[]'::jsonb
  ) as drivers,
  coalesce(
    (
      select jsonb_agg(p.turning_point order by p.sort_order, p.id)
      from route_story_policy_turning_points p
      where p.story_id = s.story_id
    ),
    '[]'::jsonb
  ) as policy_turning_points,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'source_name', src.source_name,
          'source_url', src.source_url,
          'source_type', src.source_type,
          'note', src.note
        )
        order by src.sort_order, src.id
      )
      from route_story_sources src
      where src.story_id = s.story_id
    ),
    '[]'::jsonb
  ) as sources,
  coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'timeline_event_id', te.timeline_event_id,
          'event_year', te.event_year,
          'event_month', te.event_month,
          'event_day', te.event_day,
          'event_type', te.event_type,
          'title', te.title,
          'summary', te.summary,
          'direction', te.direction,
          'source_name', te.source_name,
          'source_url', te.source_url,
          'confidence_score', te.confidence_score
        )
        order by te.event_year, te.event_month nulls first, te.event_day nulls first
      )
      from route_timeline_events te
      where te.story_id = s.story_id
    ),
    '[]'::jsonb
  ) as timeline_events
from route_stories s;

alter table route_stories enable row level security;
alter table route_story_drivers enable row level security;
alter table route_story_policy_turning_points enable row level security;
alter table route_story_sources enable row level security;
alter table route_timeline_events enable row level security;

drop policy if exists "Public can read published route stories" on route_stories;
create policy "Public can read published route stories"
on route_stories
for select
using (status = 'published');

drop policy if exists "Public can read story drivers" on route_story_drivers;
create policy "Public can read story drivers"
on route_story_drivers
for select
using (
  exists (
    select 1 from route_stories s
    where s.story_id = route_story_drivers.story_id
      and s.status = 'published'
  )
);

drop policy if exists "Public can read story turning points" on route_story_policy_turning_points;
create policy "Public can read story turning points"
on route_story_policy_turning_points
for select
using (
  exists (
    select 1 from route_stories s
    where s.story_id = route_story_policy_turning_points.story_id
      and s.status = 'published'
  )
);

drop policy if exists "Public can read story sources" on route_story_sources;
create policy "Public can read story sources"
on route_story_sources
for select
using (
  exists (
    select 1 from route_stories s
    where s.story_id = route_story_sources.story_id
      and s.status = 'published'
  )
);

drop policy if exists "Public can read timeline events" on route_timeline_events;
create policy "Public can read timeline events"
on route_timeline_events
for select
using (
  exists (
    select 1 from route_stories s
    where s.story_id = route_timeline_events.story_id
      and s.status = 'published'
  )
);
