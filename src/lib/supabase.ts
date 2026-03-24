import { createClient } from "@supabase/supabase-js";
import type { SavedAnalysis } from "@/lib/report-types";

function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY;

  if (!url || !anonKey) {
    return null;
  }

  return { url, anonKey };
}

export function isSupabaseConfigured() {
  return Boolean(getSupabaseConfig());
}

function getSupabaseClient() {
  const config = getSupabaseConfig();

  if (!config) {
    return null;
  }

  return createClient(config.url, config.anonKey);
}

function getSupabaseServerClient() {
  const config = getSupabaseConfig();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!config || !serviceRoleKey) {
    return null;
  }

  return createClient(config.url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function saveAnalysisToSupabase(record: SavedAnalysis) {
  const supabase = getSupabaseServerClient() ?? getSupabaseClient();

  if (!supabase) {
    return { ok: false as const, reason: "Supabase is not configured." };
  }

  const { error } = await supabase.from("analyses").insert({
    id: record.id,
    created_at: record.createdAt,
    candidate_name: record.input.candidateName,
    target_role: record.input.targetRole,
    source: record.source,
    is_public: true,
    score: record.result.score,
    band: record.result.band,
    action: record.result.action,
    share_text: record.result.shareText,
    analysis_input: record.input,
    analysis_result: record.result,
  });

  if (error) {
    return { ok: false as const, reason: error.message };
  }

  return { ok: true as const };
}

export async function getPublicAnalysisFromSupabase(id: string) {
  const supabase = getSupabaseServerClient() ?? getSupabaseClient();

  if (!supabase) {
    return { ok: false as const, reason: "Supabase is not configured." };
  }

  const { data, error } = await supabase
    .from("analyses")
    .select(
      "id, created_at, source, score, band, action, share_text, analysis_input, analysis_result",
    )
    .eq("id", id)
    .eq("is_public", true)
    .maybeSingle();

  if (error) {
    return { ok: false as const, reason: error.message };
  }

  if (!data) {
    return { ok: false as const, reason: "Report not found." };
  }

  const record: SavedAnalysis = {
    id: data.id,
    createdAt: data.created_at,
    input: data.analysis_input,
    result: data.analysis_result,
    source: data.source,
    storage: "supabase",
  };

  return { ok: true as const, record };
}
