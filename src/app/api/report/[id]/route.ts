import { NextResponse } from "next/server";
import { getPublicAnalysisFromPostgres } from "@/lib/postgres";
import { getPublicAnalysisFromSupabase } from "@/lib/supabase";
import type { GetAnalysisApiResponse } from "@/lib/report-types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const postgresResult = await getPublicAnalysisFromPostgres(id);

  if (postgresResult.ok) {
    return NextResponse.json<GetAnalysisApiResponse>({
      ok: true,
      report: postgresResult.record,
      storage: "postgres",
    });
  }

  const supabaseResult = await getPublicAnalysisFromSupabase(id);

  if (!supabaseResult.ok) {
    const combinedError =
      postgresResult.reason && postgresResult.reason !== "DATABASE_URL is not configured."
        ? postgresResult.reason
        : supabaseResult.reason;

    return NextResponse.json<GetAnalysisApiResponse>(
      { ok: false, error: combinedError },
      { status: 404 },
    );
  }

  return NextResponse.json<GetAnalysisApiResponse>({
    ok: true,
    report: supabaseResult.record,
    storage: "supabase",
  });
}
