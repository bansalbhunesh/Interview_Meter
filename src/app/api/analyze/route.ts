import { NextResponse } from "next/server";
import { getCachedAnalysis, getAnalysisCacheKey, setCachedAnalysis } from "@/lib/analysis-cache";
import { sanitizeAgentMode, sanitizeFocusAreas } from "@/lib/agent-config";
import { generateAnalysis } from "@/lib/ai-analysis";
import type { AnalysisInput } from "@/lib/analyzer";
import { allowRateLimitedRequest, getRequesterKey } from "@/lib/rate-limit";

const maxTextLength = 20_000;
const maxRequestsPerMinute = Number(process.env.ANALYZE_RATE_LIMIT_PER_MINUTE || 25);

export async function POST(request: Request) {
  try {
    const rate = allowRateLimitedRequest(
      getRequesterKey(request),
      maxRequestsPerMinute,
      60_000,
    );

    if (!rate.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "Too many analysis requests. Please wait a moment and try again.",
          retryAfterMs: rate.retryAfterMs,
        },
        { status: 429 },
      );
    }

    const body = (await request.json()) as Partial<AnalysisInput>;

    if (!body.resumeText || !body.jobDescription || !body.targetRole) {
      return NextResponse.json(
        { ok: false, error: "Resume, role, and job description are required." },
        { status: 400 },
      );
    }

    const input: AnalysisInput = {
      candidateName: (body.candidateName ?? "Candidate").slice(0, 80),
      targetRole: body.targetRole.slice(0, 120),
      resumeText: body.resumeText.slice(0, maxTextLength),
      jobDescription: body.jobDescription.slice(0, maxTextLength),
      agentMode: sanitizeAgentMode(body.agentMode),
      focusAreas: sanitizeFocusAreas(body.focusAreas),
    };

    const cacheKey = getAnalysisCacheKey(input);
    const cached = getCachedAnalysis(cacheKey);

    if (cached) {
      return NextResponse.json({
        ...cached,
        cache: "hit",
      });
    }

    const startedAt = Date.now();
    const analysis = await generateAnalysis(input);
    const payload = {
      ok: true as const,
      source: analysis.source,
      result: analysis.result,
      latencyMs: Date.now() - startedAt,
    };

    setCachedAnalysis(cacheKey, payload);

    return NextResponse.json({ ...payload, cache: "miss" });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to analyze this role right now." },
      { status: 500 },
    );
  }
}
