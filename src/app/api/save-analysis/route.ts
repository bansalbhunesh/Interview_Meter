import { NextResponse } from "next/server";
import { saveAnalysisToPostgres } from "@/lib/postgres";
import { saveAnalysisToSupabase } from "@/lib/supabase";
import type { SavedAnalysis } from "@/lib/report-types";

export async function POST(request: Request) {
  try {
    const record = (await request.json()) as SavedAnalysis;

    if (
      !record?.id ||
      !record?.input?.targetRole ||
      !record?.input?.resumeText ||
      !record?.input?.jobDescription
    ) {
      return NextResponse.json(
        { ok: false, error: "Invalid report payload.", storage: "local" },
        { status: 400 },
      );
    }

    const postgresResult = await saveAnalysisToPostgres(record);

    if (postgresResult.ok) {
      return NextResponse.json({ ok: true, storage: "postgres" });
    }

    const supabaseResult = await saveAnalysisToSupabase(record);

    if (!supabaseResult.ok) {
      const combinedError =
        postgresResult.reason && postgresResult.reason !== "DATABASE_URL is not configured."
          ? postgresResult.reason
          : supabaseResult.reason;

      return NextResponse.json(
        {
          ok: false,
          error: combinedError,
          storage: "local",
        },
        { status: 503 },
      );
    }

    return NextResponse.json({ ok: true, storage: "supabase" });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Could not sync analysis.", storage: "local" },
      { status: 500 },
    );
  }
}
