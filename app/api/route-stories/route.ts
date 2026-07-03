// This is the key Next.js API route for fetching route stories from the Supabase database. It handles GET requests and allows filtering by origin and destination ISO3 codes.

import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const origin = searchParams.get("origin")?.toUpperCase();
  const destination = searchParams.get("destination")?.toUpperCase();

  let query = supabaseServer
    .from("route_story_full")
    .select("*")
    .eq("status", "published")
    .order("origin_iso3", { ascending: true })
    .order("destination_iso3", { ascending: true });

  if (origin) {
    query = query.eq("origin_iso3", origin);
  }

  if (destination) {
    query = query.eq("destination_iso3", destination);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ stories: data ?? [] });
}
