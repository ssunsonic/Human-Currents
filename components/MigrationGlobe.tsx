"use client";

import { useMemo, useState } from "react";
import Map from "react-map-gl/mapbox";
import DeckGL from "@deck.gl/react";
import { ArcLayer, ScatterplotLayer } from "@deck.gl/layers";
import { MapViewState, PickingInfo } from "@deck.gl/core";
import { motion } from "framer-motion";
import { Search, Sparkles } from "lucide-react";

import countriesRaw from "@/data/countries.json";
import flowsRaw from "@/data/sample_flows.json";
import eventsRaw from "@/data/events.json";
import type { Country, MigrationEvent, MigrationFlow } from "@/lib/types";

const countries = countriesRaw as Country[];
const flows = flowsRaw as MigrationFlow[];
const events = eventsRaw as MigrationEvent[];

const INITIAL_VIEW_STATE: MapViewState = {
  longitude: 10,
  latitude: 20,
  zoom: 1.35,
  pitch: 0,
  bearing: 0,
};

const YEARS = [1990, 2000, 2010, 2020, 2024];

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

function countryByIso(iso3: string) {
  return countries.find((country) => country.iso3 === iso3);
}

function getCoordinates(iso3: string): [number, number] {
  const country = countryByIso(iso3);
  return [country?.longitude ?? 0, country?.latitude ?? 0];
}

export default function MigrationGlobe() {
  const [origin, setOrigin] = useState("CHN");
  const [year, setYear] = useState(2024);
  const [selectedFlow, setSelectedFlow] = useState<MigrationFlow | null>(null);

  const visibleFlows = useMemo(() => {
    return flows
      .filter((flow) => flow.origin_iso3 === origin && flow.year === year)
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }, [origin, year]);

  const maxValue = Math.max(...visibleFlows.map((flow) => flow.value), 1);

  const selectedEvent = useMemo(() => {
    if (!selectedFlow) return null;
    return events.find(
      (event) =>
        event.origin_iso3 === selectedFlow.origin_iso3 &&
        event.destination_iso3 === selectedFlow.destination_iso3
    );
  }, [selectedFlow]);

  const topDestinationName = visibleFlows[0]
    ? countryByIso(visibleFlows[0].destination_iso3)?.name
    : "—";

  const layers = [
    new ArcLayer<MigrationFlow>({
      id: "migration-arcs",
      data: visibleFlows,
      pickable: true,
      greatCircle: true,
      getSourcePosition: (flow) => getCoordinates(flow.origin_iso3),
      getTargetPosition: (flow) => getCoordinates(flow.destination_iso3),
      getSourceColor: [180, 215, 255, 180],
      getTargetColor: [255, 255, 255, 210],
      getWidth: (flow) => Math.max(1, Math.sqrt(flow.value / maxValue) * 8),
      getHeight: (flow) => 0.25 + Math.sqrt(flow.value / maxValue) * 0.6,
      widthMinPixels: 1,
      widthMaxPixels: 10,
      updateTriggers: {
        getWidth: [maxValue],
        getHeight: [maxValue],
      },
      onClick: (info: PickingInfo<MigrationFlow>) => {
        if (info.object) setSelectedFlow(info.object);
      },
    }),

    new ScatterplotLayer<Country>({
      id: "country-points",
      data: countries.filter(
        (country) =>
          country.iso3 === origin ||
          visibleFlows.some((flow) => flow.destination_iso3 === country.iso3)
      ),
      pickable: false,
      getPosition: (country) => [country.longitude, country.latitude],
      getRadius: (country) => (country.iso3 === origin ? 180000 : 85000),
      getFillColor: (country) =>
        country.iso3 === origin ? [255, 255, 255, 235] : [125, 180, 255, 190],
      radiusMinPixels: 3,
      radiusMaxPixels: 12,
    }),
  ];

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#05070a]">
      <DeckGL
        initialViewState={INITIAL_VIEW_STATE}
        controller={true}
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
          projection="globe"
          attributionControl={true}
        />
      </DeckGL>

      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(5,7,10,0.05)_45%,rgba(5,7,10,0.78)_100%)]" />

      <section className="absolute left-6 top-6 w-[360px] rounded-3xl glass p-5 shadow-glow">
        <div className="mb-5 flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-slate-400">
          <Sparkles size={14} />
          Human Currents
        </div>

        <h1 className="text-3xl font-semibold leading-tight tracking-[-0.04em]">
          A visual atlas of migration across borders.
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-300">
          Select an origin country and watch where people moved, how the routes
          changed over time, and what historical forces shaped each movement.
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
              {countries
                .filter((country) =>
                  flows.some((flow) => flow.origin_iso3 === country.iso3)
                )
                .map((country) => (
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
              max={YEARS.length - 1}
              step={1}
              value={YEARS.indexOf(year)}
              onChange={(event) => {
                setYear(YEARS[Number(event.target.value)]);
                setSelectedFlow(null);
              }}
              className="w-full"
            />
            <div className="mt-2 flex justify-between text-[10px] text-slate-500">
              {YEARS.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </label>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/[0.055] p-4">
            <div className="text-xs text-slate-500">Routes shown</div>
            <div className="mt-1 text-2xl font-semibold">{visibleFlows.length}</div>
          </div>
          <div className="rounded-2xl bg-white/[0.055] p-4">
            <div className="text-xs text-slate-500">Top destination</div>
            <div className="mt-1 truncate text-lg font-semibold">
              {topDestinationName}
            </div>
          </div>
        </div>
      </section>

      <section className="absolute bottom-6 left-6 w-[360px] rounded-3xl glass p-4">
        <div className="mb-3 text-xs uppercase tracking-[0.22em] text-slate-500">
          Top routes
        </div>
        <div className="space-y-2">
          {visibleFlows.map((flow) => {
            const destination = countryByIso(flow.destination_iso3);
            const isSelected =
              selectedFlow?.origin_iso3 === flow.origin_iso3 &&
              selectedFlow?.destination_iso3 === flow.destination_iso3;

            return (
              <button
                key={`${flow.origin_iso3}-${flow.destination_iso3}-${flow.year}`}
                onClick={() => setSelectedFlow(flow)}
                className={`flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                  isSelected ? "bg-white text-black" : "bg-white/[0.055] hover:bg-white/10"
                }`}
              >
                <span className="text-sm">
                  {countryByIso(flow.origin_iso3)?.name} → {destination?.name}
                </span>
                <span className="text-sm font-semibold">
                  {formatNumber(flow.value)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <motion.aside
        initial={false}
        animate={{ x: selectedFlow ? 0 : 420, opacity: selectedFlow ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 24 }}
        className="absolute right-6 top-6 w-[390px] rounded-3xl glass p-5 shadow-glow"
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
              <div className="text-xs text-slate-500">Migrant stock estimate</div>
              <div className="mt-1 text-3xl font-semibold">
                {formatNumber(selectedFlow.value)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {selectedFlow.year} · source: {selectedFlow.source}
              </div>
            </div>

            <div className="mt-5">
              <div className="text-xs uppercase tracking-[0.22em] text-slate-500">
                Why this route?
              </div>

              {selectedEvent ? (
                <div className="mt-3 space-y-4">
                  <h3 className="text-lg font-medium">{selectedEvent.title}</h3>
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
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-slate-400">
                  No curated historical note yet. Add one in
                  <code className="mx-1 rounded bg-white/10 px-1">
                    data/events.json
                  </code>
                  .
                </p>
              )}
            </div>
          </>
        )}
      </motion.aside>
    </main>
  );
}
