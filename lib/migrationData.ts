"use client";

import countriesRaw from "@/data/countries.json";
import flowsRaw from "@/data/sample_flows.json";
import eventsRaw from "@/data/events.json";
import type { Country, MigrationEvent, MigrationFlow } from "@/lib/types";

export const countries = countriesRaw as Country[];
export const flows = flowsRaw as MigrationFlow[];
export const events = eventsRaw as MigrationEvent[];

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: value >= 1_000_000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(value);
}

export function countryByIso(iso3: string) {
  return countries.find((country) => country.iso3 === iso3);
}

export function getCoordinates(iso3: string): [number, number] {
  const country = countryByIso(iso3);
  return [country?.longitude ?? 0, country?.latitude ?? 0];
}

export function routeKey(flow: MigrationFlow) {
  return `${flow.origin_iso3}-${flow.destination_iso3}-${flow.year}-${flow.metric_type}`;
}

export function getAvailableYears() {
  return Array.from(new Set(flows.map((flow) => flow.year))).sort(
    (a, b) => a - b
  );
}

export function getOriginCountries() {
  const originIso3Set = new Set(flows.map((flow) => flow.origin_iso3));

  return countries
    .filter((country) => originIso3Set.has(country.iso3))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getVisibleFlows(origin: string, year: number, routeLimit = 20) {
  return flows
    .filter((flow) => flow.origin_iso3 === origin && flow.year === year)
    .sort((a, b) => b.value - a.value)
    .slice(0, routeLimit);
}

export function getRouteTrend(selectedFlow: MigrationFlow | null) {
  if (!selectedFlow) return [];

  return flows
    .filter(
      (flow) =>
        flow.origin_iso3 === selectedFlow.origin_iso3 &&
        flow.destination_iso3 === selectedFlow.destination_iso3 &&
        flow.metric_type === selectedFlow.metric_type
    )
    .sort((a, b) => a.year - b.year);
}

export function getRouteStory(selectedFlow: MigrationFlow | null) {
  if (!selectedFlow) return null;

  return (
    events.find(
      (event) =>
        event.origin_iso3 === selectedFlow.origin_iso3 &&
        event.destination_iso3 === selectedFlow.destination_iso3
    ) ?? null
  );
}

export function getTopDestinationName(visibleFlows: MigrationFlow[]) {
  if (!visibleFlows[0]) return "—";
  return countryByIso(visibleFlows[0].destination_iso3)?.name ?? "—";
}

export function getRouteTotal(visibleFlows: MigrationFlow[]) {
  return visibleFlows.reduce((sum, flow) => sum + flow.value, 0);
}
