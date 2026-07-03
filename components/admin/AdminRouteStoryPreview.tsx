"use client";

type PreviewSource = {
  source_id?: string | null;
  source_name?: string | null;
  name?: string | null;
  publisher?: string | null;
  source_url?: string | null;
  url?: string | null;
  source_type?: string | null;
  reliability_score?: number | null;
};

type PreviewTimelineEvent = {
  timeline_event_id?: string | null;
  event_year: number;
  event_month?: number | null;
  event_day?: number | null;
  event_type?: string | null;
  title: string;
  summary: string;
  direction?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  confidence_score?: number | null;
};

type PreviewStory = {
  story_id?: string | null;
  origin_iso3: string;
  destination_iso3: string;
  title: string;
  period_start?: number | null;
  period_end?: number | null;
  movement_type?: string | null;
  summary: string;
  confidence_score?: number | null;
  status?: string | null;
  drivers?: string[];
  policy_turning_points?: string[];
  sources?: PreviewSource[];
  timeline_events?: PreviewTimelineEvent[];
};

type AdminRouteStoryPreviewProps = {
  story: PreviewStory | null;
};

function compactNumber(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

function getSourceLabel(source: PreviewSource) {
  return (
    source.source_name ||
    source.name ||
    source.publisher ||
    source.source_id ||
    "Untitled source"
  );
}

function getSourceUrl(source: PreviewSource) {
  return source.source_url || source.url || null;
}

function formatTimelineDate(event: PreviewTimelineEvent) {
  if (!event.event_month) return String(event.event_year);

  const date = new Date(
    event.event_year,
    event.event_month - 1,
    event.event_day ?? 1
  );

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: event.event_day ? "numeric" : undefined,
  }).format(date);
}

function statusClassName(status?: string | null) {
  if (status === "published") {
    return "border-emerald-400/20 bg-emerald-400/10 text-emerald-100";
  }

  if (status === "archived") {
    return "border-red-400/20 bg-red-400/10 text-red-100";
  }

  return "border-amber-400/20 bg-amber-400/10 text-amber-100";
}

export default function AdminRouteStoryPreview({
  story,
}: AdminRouteStoryPreviewProps) {
  if (!story) {
    return (
      <aside className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
        <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
          Preview
        </div>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Select or create a story to preview how it will appear to users.
        </p>
      </aside>
    );
  }

  const drivers = story.drivers ?? [];
  const policies = story.policy_turning_points ?? [];

  return (
    <aside className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto rounded-3xl border border-white/10 bg-white/[0.04] p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
          Public preview
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] ${statusClassName(
            story.status
          )}`}
        >
          {story.status || "draft"}
        </span>
      </div>

      <div className="rounded-3xl border border-white/10 bg-black/20 p-5">
        <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
          {story.origin_iso3 || "ORG"} → {story.destination_iso3 || "DST"}
        </div>

        <h2 className="mt-3 text-xl font-semibold leading-7 text-white">
          {story.title || "Untitled route story"}
        </h2>

        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-400">
          {(story.period_start || story.period_end) && (
            <span className="rounded-full border border-white/10 px-2.5 py-1">
              {story.period_start || "?"}–{story.period_end || "present"}
            </span>
          )}

          {story.movement_type && (
            <span className="rounded-full border border-white/10 px-2.5 py-1">
              {story.movement_type}
            </span>
          )}

          {story.confidence_score !== null && story.confidence_score !== undefined && (
            <span className="rounded-full border border-white/10 px-2.5 py-1">
              confidence {compactNumber(story.confidence_score)}
            </span>
          )}
        </div>

        <p className="mt-5 text-sm leading-6 text-slate-300">
          {story.summary || "No summary yet."}
        </p>

        {drivers.length > 0 && (
          <section className="mt-6">
            <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">
              Drivers
            </div>
            <div className="flex flex-wrap gap-2">
              {drivers.map((driver) => (
                <span
                  key={driver}
                  className="rounded-full bg-white/[0.07] px-3 py-1.5 text-xs text-slate-300"
                >
                  {driver}
                </span>
              ))}
            </div>
          </section>
        )}

        {policies.length > 0 && (
          <section className="mt-6">
            <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">
              Policy turning points
            </div>
            <div className="space-y-2">
              {policies.map((policy) => (
                <div
                  key={policy}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-xs leading-5 text-slate-300"
                >
                  {policy}
                </div>
              ))}
            </div>
          </section>
        )}

        {story.sources && story.sources.length > 0 && (
          <section className="mt-6">
            <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">
              Sources
            </div>

            <div className="space-y-2">
              {story.sources.map((source, index) => {
                const sourceUrl = getSourceUrl(source);

                return (
                  <div
                    key={source.source_id || getSourceLabel(source) || index}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-3"
                  >
                    <div className="text-xs font-medium text-white">
                      {sourceUrl ? (
                        <a
                          href={sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="underline decoration-white/20 underline-offset-4 hover:text-white"
                        >
                          {getSourceLabel(source)}
                        </a>
                      ) : (
                        getSourceLabel(source)
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-500">
                      {source.publisher && <span>{source.publisher}</span>}
                      {source.source_type && <span>{source.source_type}</span>}
                      {source.reliability_score !== null &&
                        source.reliability_score !== undefined && (
                          <span>score {compactNumber(source.reliability_score)}</span>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {story.timeline_events && story.timeline_events.length > 0 && (
          <section className="mt-6">
            <div className="mb-3 text-xs uppercase tracking-[0.18em] text-slate-500">
              Timeline
            </div>

            <div className="space-y-3">
              {[...story.timeline_events]
                .sort((a, b) => {
                  if (a.event_year !== b.event_year) return a.event_year - b.event_year;
                  if ((a.event_month ?? 0) !== (b.event_month ?? 0)) {
                    return (a.event_month ?? 0) - (b.event_month ?? 0);
                  }
                  return (a.event_day ?? 0) - (b.event_day ?? 0);
                })
                .map((event, index) => (
                  <div
                    key={event.timeline_event_id || `${event.event_year}-${event.title}-${index}`}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-xs font-semibold text-white">
                        {formatTimelineDate(event)}
                      </div>
                      <div className="text-[10px] uppercase tracking-[0.16em] text-slate-500">
                        {event.event_type || "event"}
                      </div>
                    </div>

                    <div className="mt-2 text-sm font-medium text-white">
                      {event.title}
                    </div>

                    <p className="mt-1 text-xs leading-5 text-slate-400">
                      {event.summary}
                    </p>
                  </div>
                ))}
            </div>
          </section>
        )}
      </div>
    </aside>
  );
}
