"use client";

import { useEffect, useMemo, useState } from "react";
import AdminRouteStoryPreview from "@/components/admin/AdminRouteStoryPreview";

type SourceRegistryItem = {
  source_id: string;
  name: string;
  publisher: string;
  url: string;
  source_type: "primary" | "secondary" | "dataset" | "academic" | "official" | "other";
  description?: string | null;
  reliability_score?: number | null;
  accessed_at?: string | null;
  aliases?: string[];
};

type StorySourceRef = {
  source_id?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  source_type?: string | null;
  publisher?: string | null;
  note?: string | null;
};

type TimelineEvent = {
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

type Story = {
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
  drivers: string[];
  policy_turning_points: string[];
  sources: StorySourceRef[];
  timeline_events: TimelineEvent[];
};

const SOURCE_TYPES = ["primary", "secondary", "dataset", "academic", "official", "other"] as const;
const DIRECTIONS = ["context", "restrictive", "expansive", "mixed"] as const;
const EVENT_TYPES = ["historical", "policy", "conflict", "economic", "refugee", "labor", "legal"] as const;

function emptyStory(): Story {
  return {
    story_id: "",
    origin_iso3: "",
    destination_iso3: "",
    title: "",
    period_start: null,
    period_end: null,
    movement_type: "mixed",
    summary: "",
    confidence_score: 0.75,
    status: "draft",
    drivers: [],
    policy_turning_points: [],
    sources: [],
    timeline_events: [],
  };
}

function emptySource(): SourceRegistryItem {
  return {
    source_id: "",
    name: "",
    publisher: "",
    url: "",
    source_type: "secondary",
    description: "",
    reliability_score: 0.8,
    accessed_at: new Date().toISOString().slice(0, 10),
    aliases: [],
  };
}

function emptyTimelineEvent(): TimelineEvent {
  return {
    event_year: new Date().getFullYear(),
    event_month: null,
    event_day: null,
    event_type: "historical",
    title: "",
    summary: "",
    direction: "context",
    source_id: "",
    source_name: "",
    source_url: "",
    confidence_score: 0.8,
  };
}

function parseNumberInput(value: string) {
  if (!value.trim()) return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function toLines(values: unknown[]) {
  return values.map((value) => String(value ?? "").trim()).filter(Boolean).join("\n");
}

function fromLines(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function sourceRefsToLines(sources: StorySourceRef[]) {
  return sources
    .map((source) => source.source_id || source.source_name || "")
    .filter(Boolean)
    .join("\n");
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [tab, setTab] = useState<"stories" | "sources">("stories");
  const [stories, setStories] = useState<Story[]>([]);
  const [sources, setSources] = useState<SourceRegistryItem[]>([]);
  const [selectedStoryId, setSelectedStoryId] = useState("");
  const [selectedSourceId, setSelectedSourceId] = useState("");
  const [storyDraft, setStoryDraft] = useState<Story | null>(null);
  const [sourceDraft, setSourceDraft] = useState<SourceRegistryItem | null>(null);
  const [driversText, setDriversText] = useState("");
  const [policyText, setPolicyText] = useState("");
  const [storySourcesText, setStorySourcesText] = useState("");
  const [sourceAliasesText, setSourceAliasesText] = useState("");
  const [storyQuery, setStoryQuery] = useState("");
  const [sourceQuery, setSourceQuery] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const sourceById = useMemo(() => {
    return new Map(sources.map((source) => [source.source_id, source]));
  }, [sources]);

  const storyPreview = useMemo(() => {
    if (!storyDraft) return null;

    const sourceRefs = fromLines(storySourcesText).map((line) => {
      const source = sourceById.get(line);
      if (source) {
        return {
          source_id: source.source_id,
          source_name: source.name,
          source_url: source.url,
          source_type: source.source_type,
          publisher: source.publisher,
          reliability_score: source.reliability_score,
        };
      }

      return { source_name: line };
    });

    return {
      ...storyDraft,
      drivers: fromLines(driversText),
      policy_turning_points: fromLines(policyText),
      sources: sourceRefs,
    };
  }, [driversText, policyText, sourceById, storyDraft, storySourcesText]);

  const filteredStories = useMemo(() => {
    const query = storyQuery.trim().toLowerCase();
    if (!query) return stories;

    return stories.filter((story) =>
      [
        story.story_id,
        story.origin_iso3,
        story.destination_iso3,
        story.title,
        story.summary,
        story.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [stories, storyQuery]);

  const filteredSources = useMemo(() => {
    const query = sourceQuery.trim().toLowerCase();
    if (!query) return sources;

    return sources.filter((source) =>
      [
        source.source_id,
        source.name,
        source.publisher,
        source.source_type,
        source.description,
        ...(source.aliases ?? []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [sources, sourceQuery]);

  function getHeaders(pass = password) {
    return { "x-admin-password": pass };
  }

  function selectStory(story: Story) {
    const normalizedStory = {
      ...story,
      drivers: story.drivers ?? [],
      policy_turning_points: story.policy_turning_points ?? [],
      sources: story.sources ?? [],
      timeline_events: story.timeline_events ?? [],
    };

    setSelectedStoryId(story.story_id || "");
    setStoryDraft(normalizedStory);
    setDriversText(toLines(normalizedStory.drivers));
    setPolicyText(toLines(normalizedStory.policy_turning_points));
    setStorySourcesText(sourceRefsToLines(normalizedStory.sources));
    setErrorMessage("");
    setStatusMessage("");
  }

  function selectSource(source: SourceRegistryItem) {
    setSelectedSourceId(source.source_id);
    setSourceDraft({
      ...source,
      aliases: source.aliases ?? [],
    });
    setSourceAliasesText(toLines(source.aliases ?? []));
    setErrorMessage("");
    setStatusMessage("");
  }

  function createStory() {
    const next = emptyStory();
    setSelectedStoryId("");
    setStoryDraft(next);
    setDriversText("");
    setPolicyText("");
    setStorySourcesText("");
    setStatusMessage("Creating a new story.");
    setErrorMessage("");
  }

  function createSource() {
    const next = emptySource();
    setSelectedSourceId("");
    setSourceDraft(next);
    setSourceAliasesText("");
    setStatusMessage("Creating a new source.");
    setErrorMessage("");
  }

  async function loadData(pass = password) {
    if (!pass.trim()) {
      setErrorMessage("Enter your admin password first.");
      return;
    }

    setIsLoading(true);
    setStatusMessage("Loading admin data...");
    setErrorMessage("");

    try {
      localStorage.setItem("human_currents_admin_password", pass);

      const [storyResponse, sourceResponse] = await Promise.all([
        fetch("/api/admin/route-stories", { headers: getHeaders(pass) }),
        fetch("/api/admin/sources", { headers: getHeaders(pass) }),
      ]);

      const storyPayload = await storyResponse.json();
      const sourcePayload = await sourceResponse.json();

      if (!storyResponse.ok) throw new Error(storyPayload.error || "Could not load stories.");
      if (!sourceResponse.ok) throw new Error(sourcePayload.error || "Could not load sources.");

      const loadedStories = storyPayload.stories ?? [];
      const loadedSources = sourcePayload.sources ?? [];

      setStories(loadedStories);
      setSources(loadedSources);

      if (loadedStories.length > 0) selectStory(loadedStories[0]);
      else createStory();

      if (loadedSources.length > 0) selectSource(loadedSources[0]);
      else createSource();

      setStatusMessage(`Loaded ${loadedStories.length} stories and ${loadedSources.length} sources.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unknown error.");
      setStatusMessage("");
    } finally {
      setIsLoading(false);
    }
  }

  async function saveStory() {
    if (!storyDraft) return;

    setIsLoading(true);
    setStatusMessage("Saving story...");
    setErrorMessage("");

    try {
      const sourceRefs = fromLines(storySourcesText).map((line) => {
        const source = sourceById.get(line);

        if (source) {
          return {
            source_id: source.source_id,
            source_name: source.name,
            source_url: source.url,
            source_type: source.source_type,
          };
        }

        return { source_name: line };
      });

      const payload: Story = {
        ...storyDraft,
        origin_iso3: storyDraft.origin_iso3.trim().toUpperCase(),
        destination_iso3: storyDraft.destination_iso3.trim().toUpperCase(),
        title: storyDraft.title.trim(),
        summary: storyDraft.summary.trim(),
        drivers: fromLines(driversText),
        policy_turning_points: fromLines(policyText),
        sources: sourceRefs,
        timeline_events: storyDraft.timeline_events ?? [],
      };

      const response = await fetch("/api/admin/route-stories", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...getHeaders(),
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Save failed.");

      const savedStory = result.story as Story;

      setStories((previous) => {
        const exists = previous.some((story) => story.story_id === savedStory.story_id);

        if (exists) {
          return previous.map((story) =>
            story.story_id === savedStory.story_id ? savedStory : story
          );
        }

        return [...previous, savedStory].sort((a, b) =>
          `${a.origin_iso3}-${a.destination_iso3}`.localeCompare(
            `${b.origin_iso3}-${b.destination_iso3}`
          )
        );
      });

      selectStory(savedStory);
      setStatusMessage("Saved story.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unknown error.");
      setStatusMessage("");
    } finally {
      setIsLoading(false);
    }
  }

  async function archiveSelectedStory() {
    if (!storyDraft?.story_id) return;

    const confirmed = window.confirm(
      `Archive "${storyDraft.title}"? It will disappear from the public app but remain in Supabase.`
    );

    if (!confirmed) return;

    setIsLoading(true);
    setStatusMessage("Archiving story...");
    setErrorMessage("");

    try {
      const response = await fetch("/api/admin/route-stories/archive", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...getHeaders(),
        },
        body: JSON.stringify({
          story_id: storyDraft.story_id,
          status: "archived",
        }),
      });

      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Archive failed.");

      const archivedStory = result.story as Story;

      setStories((previous) =>
        previous.map((story) =>
          story.story_id === archivedStory.story_id ? archivedStory : story
        )
      );

      selectStory(archivedStory);
      setStatusMessage("Story archived. It is hidden from the public app.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unknown error.");
      setStatusMessage("");
    } finally {
      setIsLoading(false);
    }
  }

  async function saveSource() {
    if (!sourceDraft) return;

    setIsLoading(true);
    setStatusMessage("Saving source...");
    setErrorMessage("");

    try {
      const payload = {
        ...sourceDraft,
        aliases: fromLines(sourceAliasesText),
      };

      const response = await fetch("/api/admin/sources", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...getHeaders(),
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Save failed.");

      const savedSource = result.source as SourceRegistryItem;

      setSources((previous) => {
        const exists = previous.some((source) => source.source_id === savedSource.source_id);

        if (exists) {
          return previous.map((source) =>
            source.source_id === savedSource.source_id ? savedSource : source
          );
        }

        return [...previous, savedSource].sort((a, b) =>
          `${a.publisher}-${a.name}`.localeCompare(`${b.publisher}-${b.name}`)
        );
      });

      selectSource(savedSource);
      setStatusMessage("Saved source.");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unknown error.");
      setStatusMessage("");
    } finally {
      setIsLoading(false);
    }
  }

  function updateTimelineEvent(index: number, patch: Partial<TimelineEvent>) {
    if (!storyDraft) return;

    setStoryDraft({
      ...storyDraft,
      timeline_events: storyDraft.timeline_events.map((event, eventIndex) =>
        eventIndex === index ? { ...event, ...patch } : event
      ),
    });
  }

  function removeTimelineEvent(index: number) {
    if (!storyDraft) return;

    setStoryDraft({
      ...storyDraft,
      timeline_events: storyDraft.timeline_events.filter((_, eventIndex) => eventIndex !== index),
    });
  }

  function addTimelineEvent() {
    if (!storyDraft) return;

    setStoryDraft({
      ...storyDraft,
      timeline_events: [...(storyDraft.timeline_events ?? []), emptyTimelineEvent()],
    });
  }

  useEffect(() => {
    const savedPassword = localStorage.getItem("human_currents_admin_password");

    if (savedPassword) {
      setPassword(savedPassword);
      loadData(savedPassword);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const editorSaveBar = storyDraft ? (
    <div className="sticky top-0 z-20 -mx-5 -mt-5 mb-5 rounded-t-3xl border-b border-white/10 bg-[#080b13]/95 px-5 py-4 backdrop-blur-xl">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Editing story
          </div>
          <div className="mt-1 line-clamp-1 text-sm font-medium text-white">
            {storyDraft.title || "Untitled story"}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={saveStory}
            disabled={isLoading}
            className="rounded-2xl bg-white px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
          >
            Save story
          </button>

          <button
            onClick={archiveSelectedStory}
            disabled={isLoading || !storyDraft.story_id || storyDraft.status === "archived"}
            className="rounded-2xl border border-red-400/20 px-4 py-2 text-sm text-red-200 disabled:opacity-50"
          >
            Archive
          </button>

          <button
            onClick={() => loadData()}
            disabled={isLoading}
            className="rounded-2xl border border-white/10 px-4 py-2 text-sm text-slate-300 disabled:opacity-50"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  ) : null;

  const sourceSaveBar = sourceDraft ? (
    <div className="sticky top-0 z-20 -mx-5 -mt-5 mb-5 rounded-t-3xl border-b border-white/10 bg-[#080b13]/95 px-5 py-4 backdrop-blur-xl">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
            Editing source
          </div>
          <div className="mt-1 line-clamp-1 text-sm font-medium text-white">
            {sourceDraft.name || "Untitled source"}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={saveSource}
            disabled={isLoading}
            className="rounded-2xl bg-white px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
          >
            Save source
          </button>

          <button
            onClick={() => loadData()}
            disabled={isLoading}
            className="rounded-2xl border border-white/10 px-4 py-2 text-sm text-slate-300 disabled:opacity-50"
          >
            Reload
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#060912] px-4 py-4 text-slate-100 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-[1800px] pb-24">
        <header className="mb-6 flex flex-col justify-between gap-4 border-b border-white/10 pb-5 lg:flex-row lg:items-end">
          <div>
            <div className="text-xs uppercase tracking-[0.32em] text-slate-500">
              Human Currents Admin
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Data management
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Manage route stories, source citations, and timeline events from
              one internal tool.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              placeholder="Admin password"
              className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-2 text-sm text-white outline-none placeholder:text-slate-600"
            />
            <button
              onClick={() => loadData()}
              disabled={isLoading}
              className="rounded-2xl bg-white px-4 py-2 text-sm font-medium text-slate-950 disabled:opacity-50"
            >
              Load
            </button>
          </div>
        </header>

        {(statusMessage || errorMessage) && (
          <div className="mb-5 grid gap-3">
            {statusMessage && (
              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
                {statusMessage}
              </div>
            )}

            {errorMessage && (
              <div className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-100">
                {errorMessage}
              </div>
            )}
          </div>
        )}

        <div className="mb-5 flex gap-2">
          {(["stories", "sources"] as const).map((value) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              className={`rounded-2xl px-4 py-2 text-sm capitalize ${
                tab === value
                  ? "bg-white text-slate-950"
                  : "border border-white/10 text-slate-300 hover:bg-white/10"
              }`}
            >
              {value}
            </button>
          ))}
        </div>

        {tab === "stories" && (
          <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)_420px]">
            <aside className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 xl:max-h-[calc(100vh-9rem)] xl:overflow-hidden">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
                    Stories
                  </div>
                  <div className="mt-1 text-sm text-slate-400">
                    {filteredStories.length} shown
                  </div>
                </div>

                <button
                  onClick={createStory}
                  className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
                >
                  New
                </button>
              </div>

              <input
                value={storyQuery}
                onChange={(event) => setStoryQuery(event.target.value)}
                placeholder="Search stories..."
                className="mb-3 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-sm text-white outline-none placeholder:text-slate-600"
              />

              <div className="space-y-2 overflow-y-auto pr-1 xl:max-h-[calc(100vh-18rem)]">
                {filteredStories.map((story) => (
                  <button
                    key={story.story_id || `${story.origin_iso3}-${story.destination_iso3}`}
                    onClick={() => selectStory(story)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      selectedStoryId === story.story_id
                        ? "border-white/30 bg-white/[0.12]"
                        : "border-white/10 bg-white/[0.035] hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      {story.origin_iso3} → {story.destination_iso3}
                    </div>
                    <div className="mt-1 line-clamp-2 text-sm font-medium text-white">
                      {story.title}
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                      <span>{story.status ?? "draft"}</span>
                      <span>·</span>
                      <span>{story.timeline_events?.length ?? 0} timeline</span>
                    </div>
                  </button>
                ))}
              </div>
            </aside>

            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              {editorSaveBar}

              {!storyDraft ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-6 text-sm text-slate-400">
                  Load admin data or create a story.
                </div>
              ) : (
                <div className="grid gap-5">
                  <div className="grid gap-4 md:grid-cols-3">
                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Origin ISO3
                      </span>
                      <input
                        value={storyDraft.origin_iso3}
                        onChange={(event) =>
                          setStoryDraft({ ...storyDraft, origin_iso3: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Destination ISO3
                      </span>
                      <input
                        value={storyDraft.destination_iso3}
                        onChange={(event) =>
                          setStoryDraft({ ...storyDraft, destination_iso3: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Status
                      </span>
                      <select
                        value={storyDraft.status ?? "draft"}
                        onChange={(event) =>
                          setStoryDraft({
                            ...storyDraft,
                            status: event.target.value as Story["status"],
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      >
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                    </label>
                  </div>

                  <label className="grid gap-2">
                    <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Title
                    </span>
                    <input
                      value={storyDraft.title}
                      onChange={(event) =>
                        setStoryDraft({ ...storyDraft, title: event.target.value })
                      }
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                    />
                  </label>

                  <div className="grid gap-4 md:grid-cols-4">
                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Period start
                      </span>
                      <input
                        value={storyDraft.period_start ?? ""}
                        onChange={(event) =>
                          setStoryDraft({
                            ...storyDraft,
                            period_start: parseNumberInput(event.target.value),
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Period end
                      </span>
                      <input
                        value={storyDraft.period_end ?? ""}
                        onChange={(event) =>
                          setStoryDraft({
                            ...storyDraft,
                            period_end: parseNumberInput(event.target.value),
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Movement type
                      </span>
                      <input
                        value={storyDraft.movement_type ?? ""}
                        onChange={(event) =>
                          setStoryDraft({ ...storyDraft, movement_type: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Confidence
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="1"
                        step="0.01"
                        value={storyDraft.confidence_score ?? ""}
                        onChange={(event) =>
                          setStoryDraft({
                            ...storyDraft,
                            confidence_score: parseNumberInput(event.target.value),
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>
                  </div>

                  <label className="grid gap-2">
                    <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Summary
                    </span>
                    <textarea
                      value={storyDraft.summary}
                      onChange={(event) =>
                        setStoryDraft({ ...storyDraft, summary: event.target.value })
                      }
                      rows={6}
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none"
                    />
                  </label>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Drivers, one per line
                      </span>
                      <textarea
                        value={driversText}
                        onChange={(event) => setDriversText(event.target.value)}
                        rows={7}
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Policy turning points, one per line
                      </span>
                      <textarea
                        value={policyText}
                        onChange={(event) => setPolicyText(event.target.value)}
                        rows={7}
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none"
                      />
                    </label>
                  </div>

                  <label className="grid gap-2">
                    <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Story source IDs, one per line
                    </span>
                    <textarea
                      value={storySourcesText}
                      onChange={(event) => setStorySourcesText(event.target.value)}
                      rows={5}
                      placeholder="undesa-ims-2024"
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none"
                    />
                  </label>

                  <div className="rounded-3xl border border-white/10 bg-black/20 p-4">
                    <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                          Timeline events
                        </div>
                        <div className="mt-1 text-sm text-slate-400">
                          Add and edit events without raw JSON.
                        </div>
                      </div>

                      <button
                        onClick={addTimelineEvent}
                        className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
                      >
                        Add event
                      </button>
                    </div>

                    <div className="grid gap-4">
                      {(storyDraft.timeline_events ?? []).map((event, index) => (
                        <div
                          key={event.timeline_event_id || index}
                          className="rounded-2xl border border-white/10 bg-white/[0.035] p-4"
                        >
                          <div className="mb-4 flex items-center justify-between">
                            <div className="text-sm font-medium text-white">
                              Event {index + 1}
                            </div>
                            <button
                              onClick={() => removeTimelineEvent(index)}
                              className="rounded-xl border border-red-400/20 px-3 py-2 text-xs text-red-200 hover:bg-red-400/10"
                            >
                              Remove
                            </button>
                          </div>

                          <div className="grid gap-3 md:grid-cols-4">
                            <input
                              value={event.event_year ?? ""}
                              onChange={(e) =>
                                updateTimelineEvent(index, {
                                  event_year: Number(e.target.value),
                                })
                              }
                              placeholder="Year"
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            />
                            <input
                              value={event.event_month ?? ""}
                              onChange={(e) =>
                                updateTimelineEvent(index, {
                                  event_month: parseNumberInput(e.target.value),
                                })
                              }
                              placeholder="Month"
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            />
                            <input
                              value={event.event_day ?? ""}
                              onChange={(e) =>
                                updateTimelineEvent(index, {
                                  event_day: parseNumberInput(e.target.value),
                                })
                              }
                              placeholder="Day"
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            />
                            <select
                              value={event.direction ?? "context"}
                              onChange={(e) =>
                                updateTimelineEvent(index, { direction: e.target.value })
                              }
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            >
                              {DIRECTIONS.map((direction) => (
                                <option key={direction} value={direction}>
                                  {direction}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="mt-3 grid gap-3 md:grid-cols-3">
                            <select
                              value={event.event_type ?? "historical"}
                              onChange={(e) =>
                                updateTimelineEvent(index, { event_type: e.target.value })
                              }
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            >
                              {EVENT_TYPES.map((type) => (
                                <option key={type} value={type}>
                                  {type}
                                </option>
                              ))}
                            </select>

                            <select
                              value={event.source_id ?? ""}
                              onChange={(e) => {
                                const selected = sourceById.get(e.target.value);
                                updateTimelineEvent(index, {
                                  source_id: e.target.value,
                                  source_name: selected?.name ?? "",
                                  source_url: selected?.url ?? "",
                                });
                              }}
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            >
                              <option value="">No registered source</option>
                              {sources.map((source) => (
                                <option key={source.source_id} value={source.source_id}>
                                  {source.source_id}
                                </option>
                              ))}
                            </select>

                            <input
                              type="number"
                              min="0"
                              max="1"
                              step="0.01"
                              value={event.confidence_score ?? ""}
                              onChange={(e) =>
                                updateTimelineEvent(index, {
                                  confidence_score: parseNumberInput(e.target.value),
                                })
                              }
                              placeholder="Confidence"
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            />
                          </div>

                          <input
                            value={event.title}
                            onChange={(e) =>
                              updateTimelineEvent(index, { title: e.target.value })
                            }
                            placeholder="Event title"
                            className="mt-3 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                          />

                          <textarea
                            value={event.summary}
                            onChange={(e) =>
                              updateTimelineEvent(index, { summary: e.target.value })
                            }
                            rows={3}
                            placeholder="Event summary"
                            className="mt-3 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm leading-6 text-white outline-none"
                          />

                          <div className="mt-3 grid gap-3 md:grid-cols-2">
                            <input
                              value={event.source_name ?? ""}
                              onChange={(e) =>
                                updateTimelineEvent(index, { source_name: e.target.value })
                              }
                              placeholder="Source name"
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            />
                            <input
                              value={event.source_url ?? ""}
                              onChange={(e) =>
                                updateTimelineEvent(index, { source_url: e.target.value })
                              }
                              placeholder="Source URL"
                              className="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </section>

            <AdminRouteStoryPreview story={storyPreview} />
          </div>
        )}

        {tab === "sources" && (
          <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
            <aside className="rounded-3xl border border-white/10 bg-white/[0.04] p-4 lg:max-h-[calc(100vh-9rem)] lg:overflow-hidden">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
                    Sources
                  </div>
                  <div className="mt-1 text-sm text-slate-400">
                    {filteredSources.length} shown
                  </div>
                </div>

                <button
                  onClick={createSource}
                  className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"
                >
                  New
                </button>
              </div>

              <input
                value={sourceQuery}
                onChange={(event) => setSourceQuery(event.target.value)}
                placeholder="Search sources..."
                className="mb-3 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-sm text-white outline-none placeholder:text-slate-600"
              />

              <div className="space-y-2 overflow-y-auto pr-1 lg:max-h-[calc(100vh-18rem)]">
                {filteredSources.map((source) => (
                  <button
                    key={source.source_id}
                    onClick={() => selectSource(source)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      selectedSourceId === source.source_id
                        ? "border-white/30 bg-white/[0.12]"
                        : "border-white/10 bg-white/[0.035] hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      {source.source_type}
                    </div>
                    <div className="mt-1 line-clamp-2 text-sm font-medium text-white">
                      {source.name}
                    </div>
                    <div className="mt-2 text-xs text-slate-500">
                      {source.publisher}
                    </div>
                  </button>
                ))}
              </div>
            </aside>

            <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              {sourceSaveBar}

              {!sourceDraft ? (
                <div className="rounded-2xl border border-white/10 bg-black/20 p-6 text-sm text-slate-400">
                  Load admin data or create a source.
                </div>
              ) : (
                <div className="grid gap-5">
                  <label className="grid gap-2">
                    <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Source ID
                    </span>
                    <input
                      value={sourceDraft.source_id}
                      onChange={(event) =>
                        setSourceDraft({ ...sourceDraft, source_id: event.target.value })
                      }
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                    />
                  </label>

                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Name
                      </span>
                      <input
                        value={sourceDraft.name}
                        onChange={(event) =>
                          setSourceDraft({ ...sourceDraft, name: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Publisher
                      </span>
                      <input
                        value={sourceDraft.publisher}
                        onChange={(event) =>
                          setSourceDraft({ ...sourceDraft, publisher: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>
                  </div>

                  <label className="grid gap-2">
                    <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      URL
                    </span>
                    <input
                      value={sourceDraft.url}
                      onChange={(event) =>
                        setSourceDraft({ ...sourceDraft, url: event.target.value })
                      }
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                    />
                  </label>

                  <div className="grid gap-4 md:grid-cols-3">
                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Type
                      </span>
                      <select
                        value={sourceDraft.source_type}
                        onChange={(event) =>
                          setSourceDraft({
                            ...sourceDraft,
                            source_type: event.target.value as SourceRegistryItem["source_type"],
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      >
                        {SOURCE_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Reliability
                      </span>
                      <input
                        type="number"
                        min="0"
                        max="1"
                        step="0.01"
                        value={sourceDraft.reliability_score ?? ""}
                        onChange={(event) =>
                          setSourceDraft({
                            ...sourceDraft,
                            reliability_score: parseNumberInput(event.target.value),
                          })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>

                    <label className="grid gap-2">
                      <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                        Accessed at
                      </span>
                      <input
                        type="date"
                        value={sourceDraft.accessed_at ?? ""}
                        onChange={(event) =>
                          setSourceDraft({ ...sourceDraft, accessed_at: event.target.value })
                        }
                        className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none"
                      />
                    </label>
                  </div>

                  <label className="grid gap-2">
                    <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Description
                    </span>
                    <textarea
                      value={sourceDraft.description ?? ""}
                      onChange={(event) =>
                        setSourceDraft({ ...sourceDraft, description: event.target.value })
                      }
                      rows={5}
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none"
                    />
                  </label>

                  <label className="grid gap-2">
                    <span className="text-xs uppercase tracking-[0.18em] text-slate-500">
                      Aliases, one per line
                    </span>
                    <textarea
                      value={sourceAliasesText}
                      onChange={(event) => setSourceAliasesText(event.target.value)}
                      rows={7}
                      className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm leading-6 text-white outline-none"
                    />
                  </label>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
