import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type IncomingSource = {
  source_id?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  source_type?: string | null;
  note?: string | null;
};

type IncomingTimelineEvent = {
  timeline_event_id?: string | null;
  event_year: number;
  event_month?: number | null;
  event_day?: number | null;
  event_type?: string | null;
  title: string;
  summary: string;
  direction?: string | null;
  source_id?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  confidence_score?: number | null;
};

type IncomingStory = {
  story_id?: string | null;
  origin_iso3: string;
  destination_iso3: string;
  title: string;
  period_start?: number | null;
  period_end?: number | null;
  movement_type?: string | null;
  summary: string;
  confidence_score?: number | null;
  status?: "draft" | "published" | "archived";
  drivers?: string[];
  policy_turning_points?: string[];
  sources?: IncomingSource[];
  timeline_events?: IncomingTimelineEvent[];
};

function cleanIso3(value: string) {
  return value.trim().toUpperCase();
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

function buildStoryId(story: IncomingStory) {
  if (story.story_id?.trim()) return story.story_id.trim();

  const origin = cleanIso3(story.origin_iso3).toLowerCase();
  const destination = cleanIso3(story.destination_iso3).toLowerCase();
  const titleSlug = slugify(story.title || "route-story");

  return `${origin}-${destination}-${titleSlug}`;
}

function nonEmptyLines(values: unknown): string[] {
  if (!Array.isArray(values)) return [];

  return values
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
}

function normalizeConfidence(value: unknown) {
  if (value === null || value === undefined || value === "") return null;

  const numberValue = Number(value);
  if (Number.isNaN(numberValue)) return null;

  return Math.min(1, Math.max(0, numberValue));
}

async function getRegistryById(sourceIds: string[]) {
  if (sourceIds.length === 0) {
    return new Map<string, { source_id: string; name: string; url: string; source_type: string }>();
  }

  const { data, error } = await supabaseAdmin
    .from("source_registry")
    .select("source_id, name, url, source_type")
    .in("source_id", sourceIds);

  if (error || !data) {
    return new Map<string, { source_id: string; name: string; url: string; source_type: string }>();
  }

  return new Map(data.map((source) => [source.source_id, source]));
}

async function hydrateSources(sources: IncomingSource[]) {
  const sourceIds = sources
    .map((source) => source.source_id?.trim())
    .filter(Boolean) as string[];

  const registryById = await getRegistryById(sourceIds);

  return sources
    .map((source, index) => {
      const sourceId = source.source_id?.trim() || null;
      const registrySource = sourceId ? registryById.get(sourceId) : null;

      const sourceName =
        source.source_name?.trim() || registrySource?.name || sourceId || null;

      if (!sourceName) return null;

      return {
        source_id: sourceId,
        source_name: sourceName,
        source_url: source.source_url?.trim() || registrySource?.url || null,
        source_type:
          source.source_type?.trim() || registrySource?.source_type || null,
        note: source.note?.trim() || null,
        sort_order: index + 1,
      };
    })
    .filter(Boolean);
}

async function hydrateTimelineEvents(events: IncomingTimelineEvent[]) {
  const sourceIds = events
    .map((event) => event.source_id?.trim())
    .filter(Boolean) as string[];

  const registryById = await getRegistryById(sourceIds);

  return events
    .filter((event) => event.event_year && event.title?.trim() && event.summary?.trim())
    .map((event, index) => {
      const sourceId = event.source_id?.trim() || null;
      const registrySource = sourceId ? registryById.get(sourceId) : null;

      return {
        timeline_event_id: event.timeline_event_id?.trim() || null,
        event_year: Number(event.event_year),
        event_month: event.event_month ?? null,
        event_day: event.event_day ?? null,
        event_type: event.event_type?.trim() || "historical",
        title: event.title.trim(),
        summary: event.summary.trim(),
        direction: event.direction?.trim() || "context",
        source_name: event.source_name?.trim() || registrySource?.name || null,
        source_url: event.source_url?.trim() || registrySource?.url || null,
        confidence_score: normalizeConfidence(event.confidence_score),
        sort_order: index + 1,
      };
    });
}

export async function GET(request: NextRequest) {
  const adminError = requireAdmin(request);
  if (adminError) return adminError;

  const { data, error } = await supabaseAdmin
    .from("route_story_full")
    .select("*")
    .order("origin_iso3", { ascending: true })
    .order("destination_iso3", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ stories: data ?? [] });
}

export async function POST(request: NextRequest) {
  const adminError = requireAdmin(request);
  if (adminError) return adminError;

  const story = (await request.json()) as IncomingStory;

  if (!story.origin_iso3 || !story.destination_iso3 || !story.title || !story.summary) {
    return NextResponse.json(
      {
        error:
          "origin_iso3, destination_iso3, title, and summary are required.",
      },
      { status: 400 }
    );
  }

  const storyId = buildStoryId(story);
  const originIso3 = cleanIso3(story.origin_iso3);
  const destinationIso3 = cleanIso3(story.destination_iso3);

  const storyRow = {
    story_id: storyId,
    origin_iso3: originIso3,
    destination_iso3: destinationIso3,
    title: story.title.trim(),
    period_start: story.period_start ?? null,
    period_end: story.period_end ?? null,
    movement_type: story.movement_type?.trim() || null,
    summary: story.summary.trim(),
    confidence_score: normalizeConfidence(story.confidence_score),
    status: story.status || "draft",
  };

  const { error: storyError } = await supabaseAdmin
    .from("route_stories")
    .upsert(storyRow, { onConflict: "story_id" });

  if (storyError) {
    return NextResponse.json({ error: storyError.message }, { status: 500 });
  }

  const drivers = nonEmptyLines(story.drivers);
  const policyTurningPoints = nonEmptyLines(story.policy_turning_points);
  const sources = await hydrateSources(story.sources ?? []);
  const timelineEvents = await hydrateTimelineEvents(story.timeline_events ?? []);

  const childDeletes = await Promise.all([
    supabaseAdmin.from("route_story_drivers").delete().eq("story_id", storyId),
    supabaseAdmin
      .from("route_story_policy_turning_points")
      .delete()
      .eq("story_id", storyId),
    supabaseAdmin.from("route_story_sources").delete().eq("story_id", storyId),
    supabaseAdmin.from("route_timeline_events").delete().eq("story_id", storyId),
  ]);

  const deleteError = childDeletes.find((result) => result.error)?.error;

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  if (drivers.length > 0) {
    const { error } = await supabaseAdmin.from("route_story_drivers").insert(
      drivers.map((driver, index) => ({
        story_id: storyId,
        driver,
        sort_order: index + 1,
      }))
    );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (policyTurningPoints.length > 0) {
    const { error } = await supabaseAdmin
      .from("route_story_policy_turning_points")
      .insert(
        policyTurningPoints.map((turningPoint, index) => ({
          story_id: storyId,
          turning_point: turningPoint,
          sort_order: index + 1,
        }))
      );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (sources.length > 0) {
    const { error } = await supabaseAdmin.from("route_story_sources").insert(
      sources.map((source) => ({
        story_id: storyId,
        ...source,
      }))
    );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (timelineEvents.length > 0) {
    const { error } = await supabaseAdmin
      .from("route_timeline_events")
      .insert(
        timelineEvents.map((event, index) => ({
          timeline_event_id:
            event.timeline_event_id || `${storyId}-${event.event_year}-${index + 1}`,
          story_id: storyId,
          origin_iso3: originIso3,
          destination_iso3: destinationIso3,
          event_year: event.event_year,
          event_month: event.event_month,
          event_day: event.event_day,
          event_type: event.event_type,
          title: event.title,
          summary: event.summary,
          direction: event.direction,
          source_name: event.source_name,
          source_url: event.source_url,
          confidence_score: event.confidence_score,
        }))
      );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: savedStory, error: readError } = await supabaseAdmin
    .from("route_story_full")
    .select("*")
    .eq("story_id", storyId)
    .maybeSingle();

  if (readError) {
    return NextResponse.json({ error: readError.message }, { status: 500 });
  }

  return NextResponse.json({ story: savedStory });
}
