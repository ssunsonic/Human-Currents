import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const origin = searchParams.get("origin")?.toUpperCase();
  const destination = searchParams.get("destination")?.toUpperCase();

  if (!origin || !destination) {
    return NextResponse.json(
      { error: "Missing required query params: origin and destination" },
      { status: 400 }
    );
  }

  const { data, error } = await supabaseServer
    .from("route_story_full")
    .select("*")
    .eq("origin_iso3", origin)
    .eq("destination_iso3", destination)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ story: data ?? null });
}
