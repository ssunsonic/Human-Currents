export type StoredRouteStorySource = {
  source_name: string;
  source_url?: string | null;
  source_type?: string | null;
  note?: string | null;
};

export type StoredTimelineEvent = {
  timeline_event_id: string;
  event_year: number;
  event_month?: number | null;
  event_day?: number | null;
  event_type: string;
  title: string;
  summary: string;
  direction?: "restrictive" | "expansive" | "mixed" | "context" | null;
  source_name?: string | null;
  source_url?: string | null;
  confidence_score?: number | null;
};

export type StoredRouteStory = {
  id: string;
  story_id: string;
  origin_iso3: string;
  destination_iso3: string;
  title: string;
  period_start: number | null;
  period_end: number | null;
  movement_type: string | null;
  summary: string;
  confidence_score: number | null;
  status: "draft" | "published" | "archived";
  drivers: string[];
  policy_turning_points: string[];
  sources: StoredRouteStorySource[];
  timeline_events: StoredTimelineEvent[];
};
