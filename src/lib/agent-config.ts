export const agentModes = ["balanced", "conservative", "aggressive"] as const;
export type AgentMode = (typeof agentModes)[number];

export function sanitizeAgentMode(input: unknown): AgentMode {
  if (typeof input !== "string") {
    return "balanced";
  }

  return (agentModes as readonly string[]).includes(input)
    ? (input as AgentMode)
    : "balanced";
}

export function sanitizeFocusAreas(input: unknown) {
  if (!Array.isArray(input)) {
    return [] as string[];
  }

  return input
    .filter((item) => typeof item === "string")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 4);
}

export function getModeSystemInstruction(mode: AgentMode) {
  if (mode === "conservative") {
    return "Be risk-averse. Penalize uncertainty. Prefer lower score adjustments. Prioritize realistic rejection risks.";
  }

  if (mode === "aggressive") {
    return "Be opportunity-seeking but still honest. Highlight high-upside positioning changes. Do not fabricate certainty.";
  }

  return "Balance opportunity and risk. Keep advice practical and conservative enough for real job seekers.";
}
