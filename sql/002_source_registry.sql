-- Human Currents source registry
-- Run after sql/001_event_storage.sql

create table if not exists source_registry (
  source_id text primary key,
  name text not null,
  publisher text not null,
  url text not null,
  source_type text not null default 'secondary' check (
    source_type in ('primary', 'secondary', 'dataset', 'academic', 'official', 'other')
  ),
  description text,
  reliability_score numeric(4,3) default 0.75 check (
    reliability_score is null or (reliability_score >= 0 and reliability_score <= 1)
  ),
  accessed_at date,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists source_aliases (
  id bigserial primary key,
  source_id text not null references source_registry(source_id) on delete cascade,
  alias text not null,
  created_at timestamptz default now()
);

create unique index if not exists idx_source_aliases_alias_lower
  on source_aliases (lower(alias));

create index if not exists idx_source_aliases_source_id
  on source_aliases(source_id);

alter table route_story_sources
  add column if not exists source_id text references source_registry(source_id);

create index if not exists idx_route_story_sources_source_id
  on route_story_sources(source_id);

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_source_registry_updated_at on source_registry;
create trigger trg_source_registry_updated_at
before update on source_registry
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
          'source_id', coalesce(src.source_id, reg.source_id),
          'source_name', coalesce(reg.name, src.source_name),
          'source_url', coalesce(reg.url, src.source_url),
          'publisher', reg.publisher,
          'source_type', coalesce(reg.source_type, src.source_type),
          'description', reg.description,
          'reliability_score', reg.reliability_score,
          'accessed_at', reg.accessed_at,
          'note', src.note
        )
        order by src.sort_order, src.id
      )
      from route_story_sources src
      left join source_registry reg
        on reg.source_id = src.source_id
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

alter table source_registry enable row level security;
alter table source_aliases enable row level security;

drop policy if exists "Public can read source registry" on source_registry;
create policy "Public can read source registry"
on source_registry
for select
using (true);

drop policy if exists "Public can read source aliases" on source_aliases;
create policy "Public can read source aliases"
on source_aliases
for select
using (true);
