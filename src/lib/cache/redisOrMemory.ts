// Distributed Upstash REST cache + bounded in-memory LRU fallback

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const memoryCache = new Map<string, MemoryEntry>();
const rateWindowMap = new Map<string, { count: number; resetAt: number }>();
const MAX_MEMORY_ITEMS = 400;

function hasUpstash(): boolean {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

async function upstashCommand<T = unknown>(args: (string | number)[]): Promise<T | null> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { result?: T };
    return data.result ?? null;
  } catch {
    return null;
  }
}

export async function cacheGet(key: string): Promise<string | null> {
  if (hasUpstash()) {
    const remote = await upstashCommand<string | null>(["GET", key]);
    if (remote) return remote;
  }
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value;
}

export async function cacheSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  if (memoryCache.size >= MAX_MEMORY_ITEMS) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });

  if (hasUpstash()) {
    await upstashCommand(["SET", key, value, "EX", ttlSeconds]);
  }
}

export async function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  if (hasUpstash()) {
    const count = await upstashCommand<number>(["INCR", bucketKey]);
    if (typeof count === "number") {
      if (count === 1) {
        await upstashCommand(["EXPIRE", bucketKey, windowSeconds]);
      }
      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
      };
    }
  }

  const now = Date.now();
  const entry = rateWindowMap.get(bucketKey);
  if (!entry || now > entry.resetAt) {
    rateWindowMap.set(bucketKey, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: limit - 1 };
  }
  entry.count += 1;
  return {
    allowed: entry.count <= limit,
    remaining: Math.max(0, limit - entry.count),
  };
}
