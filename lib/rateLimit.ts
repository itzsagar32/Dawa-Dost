/**
 * lib/rateLimit.ts — Simple in-memory rate limiter for API routes.
 *
 * Protects the GEMINI_API_KEY from abuse during the hackathon.
 * Uses a fixed-window counter per IP address.
 *
 * NOTE: In-memory state resets on every cold start (serverless), so this is
 * best-effort only — not a substitute for a proper edge/distributed limiter.
 */

interface WindowState {
  count: number;
  resetAt: number;
}

const windows = new Map<string, WindowState>();

const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS = 30; // per IP per minute

/**
 * Clean up expired windows periodically to avoid memory growth.
 */
setInterval(() => {
  const now = Date.now();
  for (const [key, state] of windows.entries()) {
    if (now > state.resetAt) {
      windows.delete(key);
    }
  }
}, WINDOW_MS);

/**
 * Check and increment the rate limit for a given IP.
 * Returns { allowed, remaining, resetAt }.
 */
export function rateLimit(ip: string): {
  allowed: boolean;
  remaining: number;
  resetAt: number;
} {
  const now = Date.now();
  const state = windows.get(ip);

  if (!state || now > state.resetAt) {
    windows.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, remaining: MAX_REQUESTS - 1, resetAt: now + WINDOW_MS };
  }

  state.count += 1;
  const remaining = Math.max(0, MAX_REQUESTS - state.count);
  return { allowed: state.count <= MAX_REQUESTS, remaining, resetAt: state.resetAt };
}
