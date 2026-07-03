import type { StoredRouteStory } from "@/lib/routeStoryTypes";

export async function fetchRouteStory(
  originIso3: string,
  destinationIso3: string
): Promise<StoredRouteStory | null> {
  const params = new URLSearchParams({
    origin: originIso3,
    destination: destinationIso3,
  });

  const response = await fetch(`/api/route-story?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch route story: ${response.status}`);
  }

  const payload = (await response.json()) as { story: StoredRouteStory | null };
  return payload.story;
}

export async function fetchRouteStoriesByOrigin(
  originIso3: string
): Promise<StoredRouteStory[]> {
  const params = new URLSearchParams({ origin: originIso3 });

  const response = await fetch(`/api/route-stories?${params.toString()}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch route stories: ${response.status}`);
  }

  const payload = (await response.json()) as { stories: StoredRouteStory[] };
  return payload.stories;
}
