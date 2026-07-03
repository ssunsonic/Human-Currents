export type Country = {
  iso3: string;
  name: string;
  latitude: number;
  longitude: number;
  region: string;
};

export type MigrationFlow = {
  origin_iso3: string;
  destination_iso3: string;
  year: number;
  value: number;
  metric_type: "stock" | "estimated_flow" | "refugee_flow";
  source: string;
};

export type MigrationEvent = {
  id: string;
  origin_iso3: string;
  destination_iso3: string;
  title: string;
  period_start: number;
  period_end: number;
  movement_type: string;
  summary: string;
  drivers: string[];
  policy_turning_points: string[];
  sources: string[];
};
