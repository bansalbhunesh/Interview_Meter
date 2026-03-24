import { NextResponse } from "next/server";
import { searchJobsAcrossProviders } from "@/lib/job-ingestion";
import { allowRateLimitedRequest, getRequesterKey } from "@/lib/rate-limit";

const jobSearchRateLimit = Number(process.env.JOB_SEARCH_RATE_LIMIT_PER_MINUTE || 20);

export async function POST(request: Request) {
  try {
    const rate = allowRateLimitedRequest(
      `jobs:${getRequesterKey(request)}`,
      jobSearchRateLimit,
      60_000,
    );

    if (!rate.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many job-search requests. Please wait and try again.",
          retryAfterMs: rate.retryAfterMs,
        },
        { status: 429 },
      );
    }

    const body = (await request.json()) as {
      query?: string;
      location?: string;
      limit?: number;
    };

    const query = body.query?.trim() || "";
    const location = body.location?.trim();

    if (query.length < 2) {
      return NextResponse.json(
        { ok: false, error: "Query must be at least 2 characters." },
        { status: 400 },
      );
    }

    const result = await searchJobsAcrossProviders({
      query,
      location,
      limit: body.limit,
    });

    return NextResponse.json({
      ok: true,
      jobs: result.jobs,
      warnings: result.warnings,
      configuredProviders: result.configuredProviders,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to fetch jobs right now." },
      { status: 500 },
    );
  }
}
