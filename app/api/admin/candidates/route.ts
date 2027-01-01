import { NextResponse } from "next/server";

import { adminErrorResponse, logAdminAuditEvent, requireAdmin, supabaseAdmin } from "@/lib/admin-api";
import { consensusFromCurrentModels } from "@/lib/ai-providers";
import { findDuplicateDocuments } from "@/lib/duplicate-detection";
import { DEFAULT_LOCALE, LOCALE_CONFIG, isValidLocale } from "@/lib/i18n/locales";

function defaultCountryForLang(lang: string): string {
  return isValidLocale(lang) ? LOCALE_CONFIG[lang].country : "global";
}

// Lower weight = reviewed first. Safer, more-corroborated candidates should
// reach a human reviewer before older-but-riskier or unconfirmed ones, so the
// FIFO created_at order alone under-prioritizes a queue that already carries
// risk_tier/consensus signals on every row.
const RISK_TIER_WEIGHT: Record<string, number> = { low: 0, medium: 1, high: 2, forbidden: 3 };
const CONSENSUS_LEVEL_WEIGHT: Record<string, number> = { unanimous: 0, majority: 1, minority: 2, single: 3 };

function candidatePriorityWeight(candidate: { risk_tier?: string | null; consensus_level?: string | null; consensus_score?: number | null }): [number, number, number] {
  const riskWeight = RISK_TIER_WEIGHT[String(candidate.risk_tier ?? "medium")] ?? RISK_TIER_WEIGHT.medium;
  const consensusWeight = CONSENSUS_LEVEL_WEIGHT[String(candidate.consensus_level ?? "")] ?? 4;
  const scoreWeight = -(candidate.consensus_score ?? 0);
  return [riskWeight, consensusWeight, scoreWeight];
}

function sortCandidatesByPriority<T extends { risk_tier?: string | null; consensus_level?: string | null; consensus_score?: number | null }>(candidates: T[]): T[] {
  return [...candidates].sort((a, b) => {
    const wa = candidatePriorityWeight(a);
    const wb = candidatePriorityWeight(b);
    for (let i = 0; i < wa.length; i++) {
      if (wa[i] !== wb[i]) return wa[i] - wb[i];
    }
    return 0;
  });
}

export async function GET(request: Request) {
  const adminError = await requireAdmin(request, "candidates.read");
  if (adminError) return adminError;
  const sb = supabaseAdmin();
  if (!sb) return adminErrorResponse("admin.candidates.supabase_client", new Error("SUPABASE_SERVICE_ROLE_KEY not configured"), 500);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "new";
  const sourceHints = searchParams.get("source_hints") ?? "all";
  // created_at desc is the tiebreaker within an equal priority tier (stable
  // sort preserves it after the priority re-sort below).
  let query = sb.from("topic_candidates").select("*").order("created_at", { ascending: false }).limit(100);
  if (status !== "all") query = query.eq("status", status);
  if (sourceHints === "with") query = query.not("source_hints", "eq", "[]").not("source_hints", "is", null);
  if (sourceHints === "without") query = query.or("source_hints.eq.[],source_hints.is.null");
  const { data: fetched, error } = await query;
  if (error) return adminErrorResponse("admin.candidates.list", error, 500);
  // Scores from models that were replaced are not ranked against scores from the current ones.
  const current: Record<string, unknown>[] = [];
  const previous: Record<string, unknown>[] = [];
  for (const row of fetched ?? []) {
    if (row.consensus_level && !consensusFromCurrentModels(row.generation_model)) {
      previous.push({ ...row, consensus_level: null, consensus_score: null, consensus_previous_model: true });
    } else current.push(row);
  }
  const data = sortCandidatesByPriority([...current, ...previous]);
  await logAdminAuditEvent(sb, request, "admin.candidates.list", {
    status,
    result_count: data?.length ?? 0,
  });
  const candidates = await Promise.all((data ?? []).map(async (candidate) => ({
    ...candidate,
    duplicate_detection: await findDuplicateDocuments(sb, {
      id: String(candidate.id ?? ""),
      title: String(candidate.title ?? ""),
      slug: String(candidate.slug ?? ""),
      lang: String(candidate.lang ?? ""),
      country: String(candidate.country ?? ""),
      category: String(candidate.category ?? ""),
      entity_id: String(candidate.entity_id ?? ""),
    }),
  })));
  return NextResponse.json({ candidates });
}

export async function POST(request: Request) {
  const adminError = await requireAdmin(request, "candidates.bulk_import");
  if (adminError) return adminError;
  const sb = supabaseAdmin();
  if (!sb) return adminErrorResponse("admin.candidates.supabase_client", new Error("SUPABASE_SERVICE_ROLE_KEY not configured"), 500);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  const rows = Array.isArray(body.candidates) ? body.candidates : [];
  if (rows.length === 0) return NextResponse.json({ error: "candidates array is required" }, { status: 400 });
  if (rows.length > 100) return NextResponse.json({ error: "max 100 candidates per import" }, { status: 400 });

  const insertRows = (rows as Record<string, unknown>[]).map((r) => ({
    title: String(r.title ?? "").trim(),
    slug: String(r.slug ?? "").trim(),
    category: String(r.category ?? "").trim(),
    lang: String(r.lang ?? DEFAULT_LOCALE).trim() || DEFAULT_LOCALE,
    country: String(r.country ?? "").trim() || defaultCountryForLang(String(r.lang ?? DEFAULT_LOCALE).trim() || DEFAULT_LOCALE),
    source: "admin_created",
    status: "new",
    subcategory: r.subcategory ? String(r.subcategory) : null,
    risk_tier: r.risk_tier ? String(r.risk_tier) : "medium",
    why_people_ask_ai: r.why_people_ask_ai ? String(r.why_people_ask_ai) : null,
    why_ai_gets_wrong: r.why_ai_gets_wrong ? String(r.why_ai_gets_wrong) : null,
    claims: Array.isArray(r.claims) ? r.claims : [],
    source_hints: Array.isArray(r.source_hints) ? r.source_hints : [],
  }));

  for (const row of insertRows) {
    if (!row.title || !row.slug || !row.category) {
      return NextResponse.json({
        error: `missing required fields (title, slug, category) in row: ${row.slug || row.title || "(unknown)"}`,
      }, { status: 400 });
    }
  }

  const rowsWithDuplicateDetection = await Promise.all(insertRows.map(async (row) => ({
    row,
    duplicate_detection: await findDuplicateDocuments(sb, row),
  })));

  const { error, data } = await sb.from("topic_candidates").insert(insertRows).select("id, slug");
  if (error) return adminErrorResponse("admin.candidates.bulk_import", error, 500);

  await logAdminAuditEvent(sb, request, "admin.candidates.bulk_import", {
    imported_count: data?.length ?? 0,
  });
  return NextResponse.json({ success: true, imported: data?.length ?? 0, candidates: data, duplicate_detection: rowsWithDuplicateDetection });
}

export async function PATCH(request: Request) {
  const adminError = await requireAdmin(request, "candidates.update");
  if (adminError) return adminError;
  const sb = supabaseAdmin();
  if (!sb) return adminErrorResponse("admin.candidates.supabase_client", new Error("SUPABASE_SERVICE_ROLE_KEY not configured"), 500);

  const body = await request.json();
  const id = String(body.id ?? "").trim();
  const status = String(body.status ?? "").trim();
  const allowed = new Set(["new", "triaged", "generated", "rejected", "reject_duplicate", "promoted"]);
  if (!id || !allowed.has(status)) return NextResponse.json({ error: "valid id and status are required" }, { status: 400 });

  const { data, error } = await sb
    .from("topic_candidates")
    .update({ status, reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .select("*")
    .single();

  if (error) return adminErrorResponse("admin.candidates.update_status", error, 500, id);
  await logAdminAuditEvent(sb, request, "admin.candidates.update_status", {
    candidate_id: id,
    status,
  });
  return NextResponse.json({ candidate: data });
}
