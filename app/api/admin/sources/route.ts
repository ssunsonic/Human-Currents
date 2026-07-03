import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

type IncomingSource = {
  source_id: string;
  name: string;
  publisher: string;
  url: string;
  source_type: "primary" | "secondary" | "dataset" | "academic" | "official" | "other";
  description?: string | null;
  reliability_score?: number | null;
  accessed_at?: string | null;
  aliases?: string[];
};

function cleanLines(values: unknown): string[] {
  if (!Array.isArray(values)) return [];

  const seen = new Set<string>();
  const output: string[] = [];

  for (const value of values) {
    const cleaned = String(value ?? "").trim();
    const key = cleaned.toLowerCase();

    if (!cleaned || seen.has(key)) continue;

    seen.add(key);
    output.push(cleaned);
  }

  return output;
}

function normalizeScore(value: unknown) {
  if (value === null || value === undefined || value === "") return null;

  const parsed = Number(value);

  if (Number.isNaN(parsed)) return null;

  return Math.min(1, Math.max(0, parsed));
}

export async function GET(request: NextRequest) {
  const adminError = requireAdmin(request);
  if (adminError) return adminError;

  const { data: sources, error: sourcesError } = await supabaseAdmin
    .from("source_registry")
    .select(
      "source_id, name, publisher, url, source_type, description, reliability_score, accessed_at"
    )
    .order("publisher", { ascending: true })
    .order("name", { ascending: true });

  if (sourcesError) {
    return NextResponse.json({ error: sourcesError.message }, { status: 500 });
  }

  const { data: aliases, error: aliasesError } = await supabaseAdmin
    .from("source_aliases")
    .select("source_id, alias")
    .order("alias", { ascending: true });

  if (aliasesError) {
    return NextResponse.json({ error: aliasesError.message }, { status: 500 });
  }

  const aliasesBySourceId = new Map<string, string[]>();

  for (const alias of aliases ?? []) {
    const current = aliasesBySourceId.get(alias.source_id) ?? [];
    current.push(alias.alias);
    aliasesBySourceId.set(alias.source_id, current);
  }

  const hydratedSources = (sources ?? []).map((source) => ({
    ...source,
    aliases: aliasesBySourceId.get(source.source_id) ?? [],
  }));

  return NextResponse.json({ sources: hydratedSources });
}

export async function POST(request: NextRequest) {
  const adminError = requireAdmin(request);
  if (adminError) return adminError;

  const source = (await request.json()) as IncomingSource;

  if (!source.source_id || !source.name || !source.publisher || !source.url || !source.source_type) {
    return NextResponse.json(
      {
        error:
          "source_id, name, publisher, url, and source_type are required.",
      },
      { status: 400 }
    );
  }

  const sourceId = source.source_id.trim();

  const { error: sourceError } = await supabaseAdmin.from("source_registry").upsert(
    {
      source_id: sourceId,
      name: source.name.trim(),
      publisher: source.publisher.trim(),
      url: source.url.trim(),
      source_type: source.source_type,
      description: source.description?.trim() || null,
      reliability_score: normalizeScore(source.reliability_score),
      accessed_at: source.accessed_at || null,
    },
    { onConflict: "source_id" }
  );

  if (sourceError) {
    return NextResponse.json({ error: sourceError.message }, { status: 500 });
  }

  const aliases = cleanLines([source.name, source.publisher, ...(source.aliases ?? [])]);

  const { error: deleteError } = await supabaseAdmin
    .from("source_aliases")
    .delete()
    .eq("source_id", sourceId);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  if (aliases.length > 0) {
    const { error: aliasError } = await supabaseAdmin.from("source_aliases").insert(
      aliases.map((alias) => ({
        source_id: sourceId,
        alias,
      }))
    );

    if (aliasError) {
      return NextResponse.json({ error: aliasError.message }, { status: 500 });
    }
  }

  const { data: savedSource, error: readError } = await supabaseAdmin
    .from("source_registry")
    .select(
      "source_id, name, publisher, url, source_type, description, reliability_score, accessed_at"
    )
    .eq("source_id", sourceId)
    .maybeSingle();

  if (readError) {
    return NextResponse.json({ error: readError.message }, { status: 500 });
  }

  return NextResponse.json({ source: { ...savedSource, aliases } });
}
