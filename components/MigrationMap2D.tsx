"use client";

import { useEffect, useMemo, useState } from "react";
import Map from "react-map-gl/mapbox";
import DeckGL from "@deck.gl/react";
import { LineLayer, ScatterplotLayer } from "@deck.gl/layers";
import { MapViewState, PickingInfo } from "@deck.gl/core";
import { motion } from "framer-motion";
import { Search, Sparkles } from "lucide-react";
import RouteTimelineStrip from "@/components/RouteTimelineStrip";

import RouteTrendChart from "@/components/RouteTrendChart";
import type { Country, MigrationEvent, MigrationFlow } from "@/lib/types";
import type { StoredRouteStory } from "@/lib/routeStoryTypes";
import { fetchRouteStory } from "@/lib/routeStoryApi";
import {
  countries,
  countryByIso,
  formatNumber,
  getAvailableYears,
  getCoordinates,
  getOriginCountries,
  getRouteStory,
  getRouteTotal,
  getRouteTrend,
  getTopDestinationName,
  getVisibleFlows,
  routeKey,
} from "@/lib/migrationData";

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: 8,
  latitude: 18,
  zoom: 1.45,
  pitch: 0,
  bearing: 0,
};

const ROUTE_LIMIT = 20;
const AVAILABLE_YEARS = getAvailableYears();
const DEFAULT_YEAR = AVAILABLE_YEARS[AVAILABLE_YEARS.length - 1] ?? 2024;
const DEFAULT_ORIGIN = "CHN";

type RouteStoryLike = MigrationEvent | StoredRouteStory;

function getSourceDisplay(source: unknown) {
  if (typeof source === "string") {
    return {
      name: source,
      url: null,
    };
  }

  if (source && typeof source === "object") {
    const value = source as {
      source_name?: string | null;
      name?: string | null;
      source_url?: string | null;
      url?: string | null;
    };

    return {
      name: value.source_name ?? value.name ?? "Unknown source",
      url: value.source_url ?? value.url ?? null,
    };
  }

  return {
    name: "Unknown source",
    url: null,
  };
}

export default function MigrationMap2D() {
  const [origin, setOrigin] = useState(DEFAULT_ORIGIN);
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [selectedFlow, setSelectedFlow] = useState<MigrationFlow | null>(null);

  const [apiRouteStory, setApiRouteStory] = useState<StoredRouteStory | null>(
    null
  );
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);

  const originCountries = useMemo(() => getOriginCountries(), []);

  const visibleFlows = useMemo(() => {
    return getVisibleFlows(origin, year, ROUTE_LIMIT);
  }, [origin, year]);

  const maxValue = Math.max(...visibleFlows.map((flow) => flow.value), 1);
  const topDestinationName = getTopDestinationName(visibleFlows);
  const routeTotal = getRouteTotal(visibleFlows);

  const localRouteStory = useMemo(() => {
    return getRouteStory(selectedFlow);
  }, [selectedFlow]);

  const selectedEvent: RouteStoryLike | null = apiRouteStory ?? localRouteStory;

  const selectedRouteTrend = useMemo(() => {
    return getRouteTrend(selectedFlow);
  }, [selectedFlow]);

  useEffect(() => {
    let cancelled = false;

    async function loadRouteStory() {
      if (!selectedFlow) {
        setApiRouteStory(null);
        setStoryError(null);
        setStoryLoading(false);
        return;
      }

      setStoryLoading(true);
      setStoryError(null);

      try {
        const story = await fetchRouteStory(
          selectedFlow.origin_iso3,
          selectedFlow.destination_iso3
        );

        if (!cancelled) {
          setApiRouteStory(story);
        }
      } catch {
        if (!cancelled) {
          setApiRouteStory(null);
          setStoryError(
            "Could not load database story. Showing local fallback if available."
          );
        }
      } finally {
        if (!cancelled) {
          setStoryLoading(false);
        }
      }
    }

    loadRouteStory();

    return () => {
      cancelled = true;
    };
  }, [selectedFlow]);

  const layers = [
    new LineLayer<MigrationFlow>({
      id: "migration-lines-2d",
      data: visibleFlows,
      pickable: true,
      getSourcePosition: (flow) => getCoordinates(flow.origin_iso3),
      getTargetPosition: (flow) => getCoordinates(flow.destination_iso3),
      getColor: (flow) => {
        const isSelected =
          selectedFlow &&
          selectedFlow.origin_iso3 === flow.origin_iso3 &&
          selectedFlow.destination_iso3 === flow.destination_iso3;

        return isSelected ? [255, 255, 255, 245] : [125, 185, 255, 165];
      },
      getWidth: (flow) => Math.max(1.2, Math.sqrt(flow.value / maxValue) * 7),
      widthMinPixels: 1.2,
      widthMaxPixels: 9,
      updateTriggers: {
        getWidth: [maxValue],
        getColor: [selectedFlow],
      },
      onClick: (info: PickingInfo<MigrationFlow>) => {
        if (info.object) setSelectedFlow(info.object);
      },
    }),

    new ScatterplotLayer<Country>({
      id: "country-points-2d",
      data: countries.filter(
        (country) =>
          country.iso3 === origin ||
          visibleFlows.some((flow) => flow.destination_iso3 === country.iso3)
      ),
      pickable: false,
      getPosition: (country) => [country.longitude, country.latitude],
      getRadius: (country) => (country.iso3 === origin ? 150000 : 65000),
      getFillColor: (country) =>
        country.iso3 === origin ? [255, 255, 255, 245] : [125, 185, 255, 190],
      radiusMinPixels: 3,
      radiusMaxPixels: 11,
    }),
  ];

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#05070a]">
      <DeckGL
        initialViewState={INITIAL_VIEW_STATE}
        controller={{ dragRotate: false }}
        layers={layers}
        getTooltip={({ object }) => {
          const flow = object as MigrationFlow | undefined;

          if (!flow?.destination_iso3) return null;

          const destination = countryByIso(flow.destination_iso3)?.name;

          return {
            text: `${countryByIso(flow.origin_iso3)?.name} → ${destination}\n${formatNumber(flow.value)} people · ${flow.year}`,
          };
        }}
      >
        <Map
          mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
          mapStyle="mapbox://styles/mapbox/dark-v11"
          projection="mercator"
          attributionControl={true}
        />
      </DeckGL>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(5,7,10,0.08)_45%,rgba(5,7,10,0.75)_100%)]" />

      <aside className="absolute left-3 top-3 z-20 flex h-[calc(100vh-1.5rem)] w-[390px] max-w-[calc(100vw-1.5rem)] flex-col gap-3 overflow-hidden pr-2 md:left-5 md:top-5 md:h-[calc(100vh-2.5rem)] md:w-[430px]">
        <section className="shrink-0 rounded-3xl glass p-5 shadow-glow">
          <div className="mb-5 flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-slate-400">
            <Sparkles size={14} />
            Human Currents
          </div>

          <h1 className="text-3xl font-semibold leading-tight tracking-[-0.04em]">
            Migration routes, made readable.
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-300">
            Explore origin-born migrant stock by destination. Select an origin,
            move through time, and click a route for route-level context.
          </p>

          <div className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-slate-500">
                <Search size={13} />
                Origin country
              </span>
              <select
                value={origin}
                onChange={(event) => {
                  setOrigin(event.target.value);
                  setSelectedFlow(null);
                }}
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm outline-none transition hover:bg-white/10"
              >
                {originCountries.map((country) => (
                  <option key={country.iso3} value={country.iso3}>
                    {country.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs uppercase tracking-[0.2em] text-slate-500">
                  Year
                </span>
                <span className="text-sm text-white">{year}</span>
              </div>

              <input
                type="range"
                min={0}
                max={AVAILABLE_YEARS.length - 1}
                step={1}
                value={Math.max(0, AVAILABLE_YEARS.indexOf(year))}
                onChange={(event) => {
                  setYear(AVAILABLE_YEARS[Number(event.target.value)]);
                  setSelectedFlow(null);
                }}
                className="w-full"
              />

              <div className="mt-2 flex justify-between text-[10px] text-slate-500">
                {AVAILABLE_YEARS.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </label>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/[0.055] p-4">
              <div className="text-xs text-slate-500">Routes shown</div>
              <div className="mt-1 text-2xl font-semibold">
                {visibleFlows.length}
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.055] p-4">
              <div className="text-xs text-slate-500">Top destination</div>
              <div className="mt-1 truncate text-lg font-semibold">
                {topDestinationName}
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-2xl bg-white/[0.055] p-4">
            <div className="text-xs text-slate-500">
              Total across displayed routes
            </div>
            <div className="mt-1 text-2xl font-semibold">
              {formatNumber(routeTotal)}
            </div>
            <div className="mt-1 text-xs leading-5 text-slate-500">
              Displayed total only; not all global destinations.
            </div>
          </div>
        </section>

        <section className="flex min-h-[52vh] flex-1 flex-col rounded-3xl glass p-4 shadow-glow md:min-h-[58vh]">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
              Top routes
            </div>
            <div className="text-xs text-slate-500">
              {visibleFlows.length} shown
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1 pb-2">
            {visibleFlows.map((flow, index) => {
              const destination = countryByIso(flow.destination_iso3);
              const isSelected =
                selectedFlow?.origin_iso3 === flow.origin_iso3 &&
                selectedFlow?.destination_iso3 === flow.destination_iso3;

              return (
                <button
                  key={routeKey(flow)}
                  onClick={() => setSelectedFlow(flow)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition ${
                    isSelected
                      ? "bg-white text-black"
                      : "bg-white/[0.055] hover:bg-white/10"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm">
                      <span className="mr-2 text-xs opacity-60">
                        #{index + 1}
                      </span>
                      {countryByIso(flow.origin_iso3)?.name} →{" "}
                      {destination?.name}
                    </div>
                    <div
                      className={`mt-1 text-xs ${
                        isSelected ? "text-black/60" : "text-slate-500"
                      }`}
                    >
                      {flow.year} · migrant stock
                    </div>
                  </div>

                  <span className="shrink-0 text-sm font-semibold">
                    {formatNumber(flow.value)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </aside>

      <motion.aside
        initial={false}
        animate={{ x: selectedFlow ? 0 : 420, opacity: selectedFlow ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 24 }}
        className="absolute right-4 top-4 z-20 max-h-[calc(100vh-2rem)] w-[390px] overflow-y-auto rounded-3xl glass p-5 pr-3 shadow-glow md:right-6 md:top-6 md:max-h-[calc(100vh-3rem)]"
      >
        {selectedFlow && (
          <>
            <button
              onClick={() => setSelectedFlow(null)}
              className="mb-4 rounded-full border border-white/10 px-3 py-1 text-xs text-slate-400 hover:bg-white/10"
            >
              Close
            </button>

            <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
              Selected route
            </div>

            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em]">
              {countryByIso(selectedFlow.origin_iso3)?.name} →{" "}
              {countryByIso(selectedFlow.destination_iso3)?.name}
            </h2>

            <div className="mt-4 rounded-2xl bg-white/[0.055] p-4">
              <div className="text-xs text-slate-500">
                Origin-born population living in destination
              </div>
              <div className="mt-1 text-3xl font-semibold">
                {formatNumber(selectedFlow.value)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {selectedFlow.year} · source: {selectedFlow.source}
              </div>
            </div>

            <div className="mt-4">
              <RouteTrendChart trend={selectedRouteTrend} />
            </div>

            {storyLoading && (
              <div className="mt-4 rounded-2xl bg-white/[0.055] p-3 text-xs text-slate-400">
                Loading route story from database...
              </div>
            )}

            {storyError && (
              <div className="mt-4 rounded-2xl border border-yellow-400/20 bg-yellow-400/10 p-3 text-xs leading-5 text-yellow-100">
                {storyError}
              </div>
            )}

            <div className="mt-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Why this route?
              </div>

              {selectedEvent ? (
                <div className="mt-3 space-y-4">
                  <h3 className="text-lg font-medium">
                    {selectedEvent.title}
                  </h3>

                  <p className="text-sm leading-6 text-slate-300">
                    {selectedEvent.summary}
                  </p>

                  <div>
                    <div className="mb-2 text-xs text-slate-500">Drivers</div>
                    <div className="flex flex-wrap gap-2">
                      {selectedEvent.drivers.map((driver) => (
                        <span
                          key={driver}
                          className="rounded-full bg-white/[0.075] px-3 py-1 text-xs text-slate-300"
                        >
                          {driver}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-xs text-slate-500">
                      Policy turning points
                    </div>
                    <ul className="space-y-2 text-sm text-slate-300">
                      {selectedEvent.policy_turning_points.map((point) => (
                        <li key={point}>• {point}</li>
                      ))}
                    </ul>
                  </div>

                  {"timeline_events" in selectedEvent &&
                      selectedEvent.timeline_events.length > 0 && (
                        <RouteTimelineStrip events={selectedEvent.timeline_events} />
                      )}

                  {selectedEvent.sources?.length > 0 && (
                    <div>
                      <div className="mb-2 text-xs text-slate-500">
                        Sources
                      </div>
                      <ul className="space-y-2 text-xs text-slate-400">
                        {selectedEvent.sources.map((source, index) => {
                          const { name, url } = getSourceDisplay(source);

                          return (
                            <li key={`${name}-${index}`}>
                              {url ? (
                                <a
                                  href={url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="underline decoration-white/20 underline-offset-4 hover:text-white"
                                >
                                  {name}
                                </a>
                              ) : (
                                name
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-slate-400">
                  No curated historical note yet. Add one in{" "}
                  <code className="rounded bg-white/10 px-1">
                    data/events.json
                  </code>{" "}
                  or seed it into Supabase.
                </p>
              )}
            </div>
          </>
        )}
      </motion.aside>
    </main>
  );
}
