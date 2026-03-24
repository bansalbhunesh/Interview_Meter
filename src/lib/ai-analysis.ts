import OpenAI from "openai";
import {
  analyzeCandidate,
  buildShareText,
  clampScore,
  getScoreMeta,
  type AnalysisInput,
  type AnalysisResult,
} from "@/lib/analyzer";
import { getModeSystemInstruction } from "@/lib/agent-config";

type AiOverlay = {
  scoreAdjustment?: number;
  strengths?: string[];
  risks?: string[];
  improvements?: string[];
  nextBestRoles?: string[];
  caution?: string;
};

export async function generateAnalysis(input: AnalysisInput): Promise<{
  source: "deterministic" | "ai";
  result: AnalysisResult;
}> {
  const baseline = analyzeCandidate(input);
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return {
      source: "deterministic",
      result: baseline,
    };
  }

  try {
    const client = new OpenAI({ apiKey });
    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      response_format: { type: "json_object" },
      temperature: 0.25,
      max_tokens: 700,
      messages: [
        {
          role: "system",
          content: [
            "You are a precise job-search strategist for a startup-grade product.",
            "Return JSON only.",
            "Never promise an interview.",
            "Use concise actionable language.",
            getModeSystemInstruction(input.agentMode ?? "balanced"),
          ].join(" "),
        },
        {
          role: "user",
          content: JSON.stringify({
            task: "Review this candidate against this role and improve the baseline analysis.",
            input,
            baseline,
            schema: {
              scoreAdjustment:
                "integer from -8 to 8 based on fit after deeper reasoning",
              strengths: ["3 concise reasons they may get shortlisted"],
              risks: ["3 concise reasons they may get rejected"],
              improvements: ["3 exact resume or positioning fixes"],
              nextBestRoles: ["up to 3 similar role titles worth targeting"],
              caution: "one sentence warning that this is probabilistic",
            },
          }),
        },
      ],
    });

    const content = completion.choices[0]?.message?.content ?? "";

    if (!content.trim()) {
      return {
        source: "deterministic",
        result: baseline,
      };
    }

    const parsed = parseModelJson(content);
    const adjustedScore = clampScore(
      baseline.score + Math.max(-8, Math.min(8, parsed.scoreAdjustment ?? 0)),
    );
    const meta = getScoreMeta(adjustedScore);

    return {
      source: "ai",
      result: {
        ...baseline,
        ...meta,
        score: adjustedScore,
        strengths: pickList(parsed.strengths, baseline.strengths),
        risks: pickList(parsed.risks, baseline.risks),
        improvements: pickList(parsed.improvements, baseline.improvements),
        nextBestRoles: pickList(parsed.nextBestRoles, baseline.nextBestRoles ?? []).slice(
          0,
          3,
        ),
        caution: safeSentence(parsed.caution, baseline.caution),
        shareText: buildShareText(
          input.candidateName,
          input.targetRole,
          adjustedScore,
          meta.band,
          meta.action,
        ),
      },
    };
  } catch {
    return {
      source: "deterministic",
      result: baseline,
    };
  }
}

function pickList(candidate: string[] | undefined, fallback: string[]) {
  const clean = (candidate ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 3);

  return clean.length ? clean : fallback;
}

function parseModelJson(rawContent: string): AiOverlay {
  try {
    return JSON.parse(rawContent) as AiOverlay;
  } catch {
    const cleaned = rawContent
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    return JSON.parse(cleaned) as AiOverlay;
  }
}

function safeSentence(candidate: string | undefined, fallback: string | undefined) {
  if (typeof candidate !== "string") {
    return fallback;
  }

  const text = candidate.trim();
  if (!text) {
    return fallback;
  }

  return text.slice(0, 220);
}
