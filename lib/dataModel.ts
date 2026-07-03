export type MetricType =
  | "stock"
  | "estimated_5yr_flow"
  | "refugee_stock"
  | "asylum_applications"
  | "oecd_annual_inflow"
  | "oecd_annual_outflow";

export type NormalizedMigrationFlow = {
  origin_iso3: string;
  destination_iso3: string;
  year: number;
  period_start?: number | null;
  period_end?: number | null;
  value: number;
  metric_type: MetricType;
  source_id: string;
  sex?: "all" | "male" | "female" | string;
  age_group?: "all" | string;
  confidence_score?: number | null;
};

export type RouteStory = {
  story_id: string;
  origin_iso3: string;
  destination_iso3: string;
  title: string;
  period_start?: number | null;
  period_end?: number | null;
  movement_type?: string | null;
  summary: string;
  drivers: string[];
  policy_turning_points: string[];
  confidence_score?: number;
  sources: Array<{
    source_name: string;
    url?: string;
    note?: string;
  }>;
};
