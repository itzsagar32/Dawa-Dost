/**
 * lib/safety.ts — Safety guard for AI outputs.
 * Detects patterns that suggest the model is giving medical advice
 * or price information (which must never come from an AI provider).
 */

const UNSAFE_OUTPUT_PATTERNS = [
  /\b(rs|rupee|₹|price|cost|expensive|cheap|affordable|money|paid)\b/i,
  /\b(take more|take less|increase|decrease|double|half dose|higher dose|lower dose)\b/i,
  /\b(stop taking|start taking|don.t take|do not take|switch to|change to|discontinue)\b/i,
];

export interface SafetyCheckResult {
  safe: boolean;
  matchedPattern?: string;
}

/**
 * Check if raw text contains any unsafe pattern.
 * Returns the matched pattern, or null if safe.
 */
export function checkSafetyGuard(raw: string): string | null {
  const lower = raw.toLowerCase();
  for (const pattern of UNSAFE_OUTPUT_PATTERNS) {
    const match = lower.match(pattern);
    if (match) return match[0];
  }
  return null;
}

/**
 * Result object version of checkSafetyGuard for programmatic checks.
 */
export function checkSafety(raw: string): SafetyCheckResult {
  const matchedPattern = checkSafetyGuard(raw);
  if (matchedPattern) return { safe: false, matchedPattern };
  return { safe: true };
}