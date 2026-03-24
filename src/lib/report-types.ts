import type { AnalysisInput, AnalysisResult } from "@/lib/analyzer";

export type AnalysisSource = "deterministic" | "ai";
export type AnalysisStorage = "local" | "supabase" | "postgres";

export type SavedAnalysis = {
  id: string;
  createdAt: string;
  input: AnalysisInput;
  result: AnalysisResult;
  source: AnalysisSource;
  storage: AnalysisStorage;
};

export type AnalyzeApiResponse = {
  ok: true;
  source: AnalysisSource;
  result: AnalysisResult;
  latencyMs?: number;
  cache?: "hit" | "miss";
};

export type SaveAnalysisApiResponse = {
  ok: boolean;
  storage: AnalysisStorage;
  error?: string;
};

export type GetAnalysisApiResponse =
  | {
      ok: true;
      report: SavedAnalysis;
      storage: AnalysisStorage;
    }
  | {
      ok: false;
      error: string;
    };
