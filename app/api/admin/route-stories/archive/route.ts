import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type ArchivePayload = {
  story_id?: string;
  status?: "draft" | "published" | "archived";
};

export async function POST(request: NextRequest) {
  const adminError = requireAdmin(request);
  if (adminError) return adminError;

  const payload = (await request.json()) as ArchivePayload;

  if (!payload.story_id) {
    return NextResponse.json(
      { error: "story_id is required." },
      { status: 400 }
    );
  }

  const nextStatus = payload.status || "archived";

  if (!["draft", "published", "archived"].includes(nextStatus)) {
    return NextResponse.json(
      { error: "Invalid status." },
      { status: 400 }
    );
  }

  const { error: updateError } = await supabaseAdmin
    .from("route_stories")
    .update({ status: nextStatus })
    .eq("story_id", payload.story_id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  const { data: story, error: readError } = await supabaseAdmin
    .from("route_story_full")
    .select("*")
    .eq("story_id", payload.story_id)
    .maybeSingle();

  if (readError) {
    return NextResponse.json({ error: readError.message }, { status: 500 });
  }

  return NextResponse.json({ story });
}
