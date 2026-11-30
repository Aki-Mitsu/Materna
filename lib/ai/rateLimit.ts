export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
  window: 'minute' | 'hour' | 'day';
}

interface RateWindowConfig {
  name: 'minute' | 'hour' | 'day';
  maxRequests: number;
  windowMs: number;
}

const RATE_WINDOWS: RateWindowConfig[] = [
  { name: 'minute', maxRequests: 6, windowMs: 60 * 1000 },
  { name: 'hour', maxRequests: 40, windowMs: 60 * 60 * 1000 },
  { name: 'day', maxRequests: 100, windowMs: 24 * 60 * 60 * 1000 },
];

const MAX_WINDOW_MS = 24 * 60 * 60 * 1000;
const MAX_BUCKETS = 1000;

// Sliding-window timestamps per verified user.id
const userRequestLog = new Map<string, number[]>();

function pruneStaleBuckets(now: number) {
  if (userRequestLog.size <= MAX_BUCKETS) return;
  for (const [key, timestamps] of userRequestLog.entries()) {
    const active = timestamps.filter((t) => now - t < MAX_WINDOW_MS);
    if (active.length === 0) {
      userRequestLog.delete(key);
    } else {
      userRequestLog.set(key, active);
    }
  }
}

/**
 * Multi-window sliding-window rate limiter keyed strictly on verified Supabase user.id.
 * Enforces burst (6/min), hourly (40/hr), and daily (100/day) caps.
 */
export function checkUserRateLimit(userId: string, now = Date.now()): RateLimitResult {
  pruneStaleBuckets(now);

  const history = (userRequestLog.get(userId) || []).filter((t) => now - t < MAX_WINDOW_MS);

  for (const win of RATE_WINDOWS) {
    const windowStart = now - win.windowMs;
    const inWindow = history.filter((t) => t > windowStart);

    if (inWindow.length >= win.maxRequests) {
      const oldestInWindow = inWindow[0];
      const resetAt = oldestInWindow + win.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

      userRequestLog.set(userId, history);

      return {
        allowed: false,
        limit: win.maxRequests,
        remaining: 0,
        retryAfterSeconds,
        resetAt,
        window: win.name,
      };
    }
  }

  history.push(now);
  userRequestLog.set(userId, history);

  // Report remaining based on the tightest (per-minute) window for normal responses
  const minuteWin = RATE_WINDOWS[0];
  const minuteCount = history.filter((t) => t > now - minuteWin.windowMs).length;
  const oldestMinute = history.find((t) => t > now - minuteWin.windowMs) ?? now;

  return {
    allowed: true,
    limit: minuteWin.maxRequests,
    remaining: Math.max(0, minuteWin.maxRequests - minuteCount),
    retryAfterSeconds: 0,
    resetAt: oldestMinute + minuteWin.windowMs,
    window: 'minute',
  };
}

export function buildRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
  };

  if (!result.allowed && result.retryAfterSeconds > 0) {
    headers['Retry-After'] = String(result.retryAfterSeconds);
  }

  return headers;
}
