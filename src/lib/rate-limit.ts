type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

export function allowRateLimitedRequest(
  key: string,
  maxRequests: number,
  windowMs: number,
) {
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || now > current.resetAt) {
    buckets.set(key, {
      count: 1,
      resetAt: now + windowMs,
    });

    return { ok: true as const, remaining: maxRequests - 1, retryAfterMs: 0 };
  }

  if (current.count >= maxRequests) {
    return {
      ok: false as const,
      remaining: 0,
      retryAfterMs: Math.max(0, current.resetAt - now),
    };
  }

  current.count += 1;
  buckets.set(key, current);

  return {
    ok: true as const,
    remaining: Math.max(0, maxRequests - current.count),
    retryAfterMs: 0,
  };
}

export function getRequesterKey(request: Request) {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    return xff.split(",")[0]?.trim() || "unknown";
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }

  return "unknown";
}
