import type { AgentMode } from "@/lib/agent-config";

export type ScoreBand = "Low" | "Possible" | "Strong" | "High";

export type AnalysisInput = {
  candidateName: string;
  targetRole: string;
  resumeText: string;
  jobDescription: string;
  agentMode?: AgentMode;
  focusAreas?: string[];
};

export type AnalysisResult = {
  score: number;
  band: ScoreBand;
  action: "Apply now" | "Improve first" | "Skip";
  confidenceLabel: string;
  matchingSkills: string[];
  missingSkills: string[];
  strengths: string[];
  risks: string[];
  improvements: string[];
  shareText: string;
  fitBreakdown?: {
    skillCoverage: number;
    evidenceStrength: number;
    seniorityAlignment: number;
    roleAlignment: number;
  };
  nextBestRoles?: string[];
  caution?: string;
};

const trackedSkills = [
  "react",
  "next.js",
  "typescript",
  "javascript",
  "node",
  "python",
  "sql",
  "aws",
  "docker",
  "kubernetes",
  "figma",
  "product",
  "analytics",
  "experimentation",
  "machine learning",
  "ai",
  "communication",
  "leadership",
  "api",
  "data",
  "stakeholder",
];

const seniorityWords = ["senior", "lead", "staff", "principal", "manager", "director"];

function normalize(text: string) {
  return text.toLowerCase().replace(/[^\w.+# ]/g, " ");
}

function uniqueMatches(haystack: string, words: string[]) {
  return words.filter((word, index) => {
    const pattern = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    return pattern.test(haystack) && words.indexOf(word) === index;
  });
}

function hasMetricLanguage(text: string) {
  return /\b\d+%|\b\d+x|\b\d+\+|\bmillion\b|\bk\b|\breduced\b|\bincreased\b|\bgrew\b/i.test(text);
}

function inferBand(score: number): ScoreBand {
  if (score >= 78) return "High";
  if (score >= 62) return "Strong";
  if (score >= 42) return "Possible";
  return "Low";
}

function inferAction(score: number): AnalysisResult["action"] {
  if (score >= 70) return "Apply now";
  if (score >= 42) return "Improve first";
  return "Skip";
}

export function clampScore(score: number) {
  return Math.max(16, Math.min(92, score));
}

export function getScoreMeta(score: number) {
  const band = inferBand(score);
  const action = inferAction(score);

  return {
    band,
    action,
    confidenceLabel:
      band === "High"
        ? "High shortlist potential"
        : band === "Strong"
          ? "Strong but not automatic"
          : band === "Possible"
            ? "Fixable before applying"
            : "Low confidence right now",
  };
}

export function buildShareText(
  candidateName: string,
  targetRole: string,
  score: number,
  band: ScoreBand,
  action: AnalysisResult["action"],
) {
  return `${candidateName || "Candidate"} got a ${score}/100 Interview Reality Check for ${targetRole}. Band: ${band}. Action: ${action}.`;
}

export function analyzeCandidate(input: AnalysisInput): AnalysisResult {
  const resume = normalize(input.resumeText);
  const job = normalize(input.jobDescription);
  const matched = uniqueMatches(resume, trackedSkills).filter((skill) => job.includes(skill));
  const missing = uniqueMatches(job, trackedSkills).filter((skill) => !resume.includes(skill));
  const jobNeedsSeniority = seniorityWords.some((word) => job.includes(word));
  const resumeShowsSeniority = seniorityWords.some((word) => resume.includes(word));
  const metricsPresent = hasMetricLanguage(input.resumeText);
  const roleWords = normalize(input.targetRole).split(/\s+/).filter(Boolean);
  const roleAlignment = roleWords.some((word) => word.length > 3 && resume.includes(word));

  let score = 28;
  score += matched.length * 8;
  score -= Math.min(missing.length, 4) * 4;
  score += metricsPresent ? 10 : 0;
  score += roleAlignment ? 8 : 0;
  score += jobNeedsSeniority && !resumeShowsSeniority ? -10 : 4;

  if (input.agentMode === "conservative") {
    score -= 4;
  }

  if (input.agentMode === "aggressive") {
    score += 2;
  }

  score = clampScore(score);
  const { band, action, confidenceLabel } = getScoreMeta(score);

  const fitBreakdown = {
    skillCoverage: Math.max(10, Math.min(100, Math.round((matched.length / 8) * 100))),
    evidenceStrength: metricsPresent ? 78 : 42,
    seniorityAlignment: jobNeedsSeniority && !resumeShowsSeniority ? 38 : 74,
    roleAlignment: roleAlignment ? 76 : 48,
  };

  const strengths = [
    matched.length
      ? `Your resume already mirrors ${matched.length} important skills from the job description.`
      : "You have some overlap, but the resume is not yet echoing the language in the role.",
    metricsPresent
      ? "There are measurable outcomes on the resume, which improves recruiter trust."
      : "The experience reads more like responsibilities than proof of impact.",
    roleAlignment
      ? `Your profile already signals alignment with the target role: ${input.targetRole}.`
      : `The target role is clear, but the resume is not framing you strongly for ${input.targetRole}.`,
  ];

  const risks = [
    missing.length
      ? `Missing or invisible skills: ${missing.slice(0, 4).join(", ")}.`
      : "No obvious hard-skill gaps were detected from the tracked keywords.",
    !metricsPresent
      ? "Few quantified outcomes were found, which can lower shortlist confidence."
      : "Impact language exists, but some bullets could still be sharpened further.",
    jobNeedsSeniority && !resumeShowsSeniority
      ? "The job sounds senior, while your resume does not strongly signal seniority."
      : "Seniority mismatch does not appear to be the main blocker.",
  ];

  const improvements = [
    missing.length
      ? `Add evidence for ${missing.slice(0, 3).join(", ")} with one project or work bullet each.`
      : "Tailor the summary and top bullets to mirror the exact language from the job post.",
    metricsPresent
      ? "Move your strongest quantified achievement into the first third of the resume."
      : "Rewrite at least 3 bullets with metrics such as percent improvement, revenue, users, or time saved.",
    `Create a role-specific headline such as "${input.targetRole} building ${matched[0] ?? "data-driven"} products and systems."`,
  ];

  if (input.focusAreas?.includes("salary-positioning")) {
    improvements[2] =
      "Add impact and ownership scope clearly (team size, revenue/users influenced) to strengthen compensation positioning.";
  }

  const nextBestRoles = [
    input.targetRole,
    "Full Stack Engineer",
    "Product Engineer",
    "Software Engineer",
  ]
    .filter(Boolean)
    .filter((role, index, all) => all.indexOf(role) === index)
    .slice(0, 3);

  const shareText = buildShareText(
    input.candidateName,
    input.targetRole,
    score,
    band,
    action,
  );

  return {
    score,
    band,
    action,
    confidenceLabel,
    matchingSkills: matched,
    missingSkills: missing,
    strengths,
    risks,
    improvements,
    shareText,
    fitBreakdown,
    nextBestRoles,
    caution:
      "This is a probabilistic guidance engine, not a guarantee. Hiring outcomes are influenced by hidden criteria and timing.",
  };
}
