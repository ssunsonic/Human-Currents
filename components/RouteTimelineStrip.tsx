"use client";

type RouteTimelineEvent = {
  timeline_event_id?: string;
  id?: string;
  event_year: number;
  event_month?: number | null;
  event_day?: number | null;
  event_type?: string | null;
  title: string;
  summary: string;
  direction?: "restrictive" | "expansive" | "mixed" | "context" | null;
  source_name?: string | null;
  source_url?: string | null;
  confidence_score?: number | null;
};

type RouteTimelineStripProps = {
  events: RouteTimelineEvent[];
};

function formatEventDate(event: RouteTimelineEvent) {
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

function getDirectionLabel(direction?: RouteTimelineEvent["direction"]) {
  if (!direction) return null;

  const labels: Record<string, string> = {
    restrictive: "Restrictive",
    expansive: "Expansive",
    mixed: "Mixed",
    context: "Context",
  };

  return labels[direction] ?? direction;
}

function getEventTypeLabel(eventType?: string | null) {
  if (!eventType) return "Event";

  return eventType
    .replaceAll("_", " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

export default function RouteTimelineStrip({ events }: RouteTimelineStripProps) {
  if (!events.length) return null;

  const sortedEvents = [...events].sort((a, b) => {
    if (a.event_year !== b.event_year) return a.event_year - b.event_year;
    if ((a.event_month ?? 0) !== (b.event_month ?? 0)) {
      return (a.event_month ?? 0) - (b.event_month ?? 0);
    }
    return (a.event_day ?? 0) - (b.event_day ?? 0);
  });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
          Timeline
        </div>
        <div className="text-xs text-slate-500">
          {sortedEvents.length} events
        </div>
      </div>

      <div className="relative space-y-4">
        <div className="absolute bottom-3 left-[4.4rem] top-3 w-px bg-white/10" />

        {sortedEvents.map((event, index) => {
          const key =
            event.timeline_event_id ??
            event.id ??
            `${event.event_year}-${event.title}-${index}`;

          const directionLabel = getDirectionLabel(event.direction);

          return (
            <article
              key={key}
              className="relative grid grid-cols-[4rem_1fr] gap-4"
            >
              <div className="pt-1 text-right">
                <div className="text-sm font-semibold text-white">
                  {event.event_year}
                </div>
                {event.event_month && (
                  <div className="mt-1 text-[10px] text-slate-500">
                    {formatEventDate(event)
                      .replace(String(event.event_year), "")
                      .trim()}
                  </div>
                )}
              </div>

              <div className="relative rounded-2xl bg-white/[0.055] p-4">
                <div className="absolute -left-[1.08rem] top-5 h-3 w-3 rounded-full border border-white/30 bg-white shadow-[0_0_0_5px_rgba(255,255,255,0.06)]" />

                <div className="mb-2 flex flex-wrap gap-2">
                  <span className="rounded-full bg-white/[0.075] px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-slate-400">
                    {getEventTypeLabel(event.event_type)}
                  </span>

                  {directionLabel && (
                    <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-slate-400">
                      {directionLabel}
                    </span>
                  )}
                </div>

                <h4 className="text-sm font-medium leading-5 text-white">
                  {event.title}
                </h4>

                <p className="mt-2 text-xs leading-5 text-slate-400">
                  {event.summary}
                </p>

                {(event.source_name || event.source_url) && (
                  <div className="mt-3 text-[11px] text-slate-500">
                    Source:{" "}
                    {event.source_url ? (
                      <a
                        href={event.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-white/20 underline-offset-4 hover:text-white"
                      >
                        {event.source_name ?? event.source_url}
                      </a>
                    ) : (
                      event.source_name
                    )}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
