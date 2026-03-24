import { createHash } from "node:crypto";
import type { AnalyzeApiResponse } from "@/lib/report-types";

type CacheEntry = {
  data: AnalyzeApiResponse;
  expiresAt: number;
};

const analysisCache = new Map<string, CacheEntry>();
const defaultTtlMs = Number(process.env.ANALYSIS_CACHE_TTL_MS || 5 * 60_000);

function pruneExpired() {
  const now = Date.now();

  for (const [key, value] of analysisCache.entries()) {
    if (value.expiresAt <= now) {
      analysisCache.delete(key);
    }
  }
}

export function getAnalysisCacheKey(payload: unknown) {
  const text = JSON.stringify(payload);
  return createHash("sha256").update(text).digest("hex");
}

export function getCachedAnalysis(cacheKey: string) {
  pruneExpired();
  const entry = analysisCache.get(cacheKey);

  if (!entry) {
    return null;
  }

  return entry.data;
}

export function setCachedAnalysis(cacheKey: string, data: AnalyzeApiResponse) {
  analysisCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + defaultTtlMs,
  });
}
