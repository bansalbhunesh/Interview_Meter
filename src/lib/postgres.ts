import { Pool } from "pg";
import type { SavedAnalysis } from "@/lib/report-types";

let pool: Pool | null = null;

function getDatabaseUrl() {
  return process.env.DATABASE_URL?.trim() || "";
}

export function isPostgresConfigured() {
  return Boolean(getDatabaseUrl());
}

function getPool() {
  const connectionString = getDatabaseUrl();

  if (!connectionString) {
    return null;
  }

  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: {
        rejectUnauthorized: false,
      },
    });
  }

  return pool;
}

export async function ensureAnalysesTable() {
  const pg = getPool();

  if (!pg) {
    return { ok: false as const, reason: "DATABASE_URL is not configured." };
  }

  try {
    await pg.query(`
      create table if not exists public.analyses (
        id text primary key,
        created_at timestamptz not null default now(),
        candidate_name text not null,
        target_role text not null,
        source text not null check (source in ('deterministic', 'ai')),
        is_public boolean not null default true,
        score integer not null,
        band text not null,
        action text not null,
        share_text text not null,
        analysis_input jsonb not null,
        analysis_result jsonb not null
      )
    `);

    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      reason: error instanceof Error ? error.message : "Could not initialize table.",
    };
  }
}

export async function saveAnalysisToPostgres(record: SavedAnalysis) {
  const pg = getPool();

  if (!pg) {
    return { ok: false as const, reason: "DATABASE_URL is not configured." };
  }

  const ensure = await ensureAnalysesTable();
  if (!ensure.ok) {
    return ensure;
  }

  try {
    await pg.query(
      `
        insert into public.analyses (
          id,
          created_at,
          candidate_name,
          target_role,
          source,
          is_public,
          score,
          band,
          action,
          share_text,
          analysis_input,
          analysis_result
        )
        values (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb
        )
        on conflict (id) do update set
          created_at = excluded.created_at,
          candidate_name = excluded.candidate_name,
          target_role = excluded.target_role,
          source = excluded.source,
          is_public = excluded.is_public,
          score = excluded.score,
          band = excluded.band,
          action = excluded.action,
          share_text = excluded.share_text,
          analysis_input = excluded.analysis_input,
          analysis_result = excluded.analysis_result
      `,
      [
        record.id,
        record.createdAt,
        record.input.candidateName,
        record.input.targetRole,
        record.source,
        true,
        record.result.score,
        record.result.band,
        record.result.action,
        record.result.shareText,
        JSON.stringify(record.input),
        JSON.stringify(record.result),
      ],
    );

    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      reason: error instanceof Error ? error.message : "Could not save report.",
    };
  }
}

export async function getPublicAnalysisFromPostgres(id: string) {
  const pg = getPool();

  if (!pg) {
    return { ok: false as const, reason: "DATABASE_URL is not configured." };
  }

  const ensure = await ensureAnalysesTable();
  if (!ensure.ok) {
    return ensure;
  }

  try {
    const result = await pg.query(
      `
        select
          id,
          created_at,
          source,
          analysis_input,
          analysis_result
        from public.analyses
        where id = $1 and is_public = true
        limit 1
      `,
      [id],
    );

    if (!result.rowCount) {
      return { ok: false as const, reason: "Report not found." };
    }

    const row = result.rows[0];
    const record: SavedAnalysis = {
      id: row.id as string,
      createdAt: new Date(row.created_at as string).toISOString(),
      source: row.source as SavedAnalysis["source"],
      input: row.analysis_input as SavedAnalysis["input"],
      result: row.analysis_result as SavedAnalysis["result"],
      storage: "postgres",
    };

    return { ok: true as const, record };
  } catch (error) {
    return {
      ok: false as const,
      reason: error instanceof Error ? error.message : "Could not load report.",
    };
  }
}
