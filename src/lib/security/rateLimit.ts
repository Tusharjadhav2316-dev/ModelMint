import "server-only";

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtEpochSeconds: number;
  retryAfterSeconds: number;
  backend: "upstash_redis" | "in_memory_fallback";
}

interface MemoryBucket {
  count: number;
  resetAtMs: number;
}

const DEFAULT_LIMIT = 10;
const DEFAULT_WINDOW_SECONDS = 60;
const MAX_MEMORY_BUCKETS = 2_000;

const globalForRateLimit = globalThis as typeof globalThis & {
  __modelmintRateLimitBuckets?: Map<string, MemoryBucket>;
};

function getMemoryBuckets(): Map<string, MemoryBucket> {
  if (!globalForRateLimit.__modelmintRateLimitBuckets) {
    globalForRateLimit.__modelmintRateLimitBuckets = new Map();
  }
  return globalForRateLimit.__modelmintRateLimitBuckets;
}

export function clearInMemoryRateLimitsForTests(): void {
  getMemoryBuckets().clear();
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 128);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 128);
  return "127.0.0.1";
}

async function checkUpstashFixedWindow(params: {
  key: string;
  limit: number;
  windowSeconds: number;
  upstashUrl: string;
  upstashToken: string;
}): Promise<RateLimitDecision> {
  const nowMs = Date.now();
  const windowMs = params.windowSeconds * 1000;
  const bucketIndex = Math.floor(nowMs / windowMs);
  const bucketKey = `${params.key}:${bucketIndex}`;
  const resetAtMs = (bucketIndex + 1) * windowMs;

  const pipelineUrl = `${params.upstashUrl.replace(/\/$/, "")}/pipeline`;
  const response = await fetch(pipelineUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.upstashToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", bucketKey],
      ["EXPIRE", bucketKey, params.windowSeconds + 5],
    ]),
    signal: AbortSignal.timeout(3_000),
  });

  if (!response.ok) {
    throw new Error(`Upstash REST rate limit error (${response.status})`);
  }

  const results = (await response.json()) as Array<{ result?: number }>;
  const count = Number(results?.[0]?.result ?? 1);
  const allowed = count <= params.limit;

  return {
    allowed,
    limit: params.limit,
    remaining: Math.max(0, params.limit - count),
    resetAtEpochSeconds: Math.ceil(resetAtMs / 1000),
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
    backend: "upstash_redis",
  };
}

export async function enforceIpRateLimit(params: {
  ip: string;
  scope?: string;
  limit?: number;
  windowSeconds?: number;
}): Promise<RateLimitDecision> {
  const limit = params.limit ?? DEFAULT_LIMIT;
  const windowSeconds = params.windowSeconds ?? DEFAULT_WINDOW_SECONDS;
  const scope = params.scope ?? "workload-parse";
  const key = `modelmint:rl:${scope}:${params.ip}`;

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (upstashUrl && upstashToken) {
    try {
      return await checkUpstashFixedWindow({
        key,
        limit,
        windowSeconds,
        upstashUrl,
        upstashToken,
      });
    } catch {
      // Fall back safely to process-local limiter when Redis is transiently unreachable
    }
  }

  const buckets = getMemoryBuckets();
  const nowMs = Date.now();
  const windowMs = windowSeconds * 1000;

  if (buckets.size >= MAX_WORKLOAD_BUCKETS_THRESHOLD) {
    for (const [k, entry] of buckets.entries()) {
      if (entry.resetAtMs <= nowMs) {
        buckets.delete(k);
      }
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAtMs <= nowMs) {
    const resetAtMs = nowMs + windowMs;
    buckets.set(key, { count: 1, resetAtMs });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAtEpochSeconds: Math.ceil(resetAtMs / 1000),
      retryAfterSeconds: 0,
      backend: "in_memory_fallback",
    };
  }

  existing.count += 1;
  const allowed = existing.count <= limit;

  return {
    allowed,
    limit,
    remaining: Math.max(0, limit - existing.count),
    resetAtEpochSeconds: Math.ceil(existing.resetAtMs / 1000),
    retryAfterSeconds: allowed
      ? 0
      : Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000)),
    backend: "in_memory_fallback",
  };
}

const MAX_WORKLOAD_BUCKETS_THRESHOLD = MAX_MEMORY_BUCKETS;
