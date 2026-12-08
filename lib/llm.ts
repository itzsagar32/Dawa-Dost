/**
 * lib/llm.ts — the ONLY file allowed to call an AI provider.
 *
 * callLLM supports two modes:
 *  - useLocalDataset: true  → fully offline, uses dataset from data-loader.
 *  - useLocalDataset: false → uses Gemini (or fallback) via API.
 *
 * SAFETY: All AI outputs pass through the safety guard before being returned.
 * Outputs matching UNSAFE_PATTERNS are rejected with an error.
 */

import { z } from "zod";
import type { CallLLMOptions } from "./types";
import { GeminiProvider } from "./providers/gemini";
import { FallbackProvider } from "./providers/fallback";
import { checkSafetyGuard } from "./safety";
import { localExplainOne } from "./dataset-utils";
import { parseAndValidate } from "./json-utils";

/* ---------- ERROR CLASSES ---------- */

export class LLMUnavailableError extends Error {
  public readonly code: string;
  public readonly retryable: boolean;
  public readonly details?: unknown;
  constructor(message: string, opts?: { code?: string; retryable?: boolean; details?: unknown }) {
    super(message);
    this.name = "LLMUnavailableError";
    this.code = opts?.code ?? "llm_unavailable";
    this.retryable = opts?.retryable ?? false;
    this.details = opts?.details;
    Object.setPrototypeOf(this, LLMUnavailableError.prototype);
  }
}

/* ---------- PROVIDER FACTORIES ---------- */

function getEnv(key: string): string | undefined {
  return process.env[key];
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes("429") || lower.includes("quota") || lower.includes("rate limit") ||
    lower.includes("5xx") || lower.includes("500") || lower.includes("502") ||
    lower.includes("503") || lower.includes("504") || lower.includes("unavailable")
  );
}

function isJsonError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes("invalid json") || lower.includes("parse error") ||
    lower.includes("syntaxerror") || lower.includes("unexpected token") ||
    lower.includes("zod") || lower.includes("validation")
  );
}

function buildPrimaryProvider(apiKeyOverride?: string): { provider: null; apiKey: string | undefined } | { provider: GeminiProvider; apiKey: string } {
  const apiKey = apiKeyOverride || getEnv("GEMINI_API_KEY");
  const model = getEnv("GEMINI_MODEL_TEXT") || getEnv("GEMINI_MODEL_VISION") || "gemini-2.0-flash";
  if (!apiKey) return { provider: null, apiKey: undefined };
  return { provider: new GeminiProvider({ apiKey, model }), apiKey: apiKey };
}

function buildFallbackProvider(): { provider: FallbackProvider | null; apiKey: string | undefined } {
  const providerName = getEnv("FALLBACK_PROVIDER");
  const apiKey = getEnv("FALLBACK_API_KEY");
  const model = getEnv("FALLBACK_MODEL");
  if (!providerName || !apiKey) return { provider: null, apiKey: undefined };
  return { provider: new FallbackProvider({ apiKey, model }), apiKey };
}

/* ---------- PUBLIC API ---------- */

export async function callLLM(opts: CallLLMOptions): Promise<any> {
  // Local dataset mode — fully offline
  if (opts.useLocalDataset) {
    if (opts.task === "text" && opts.medicines) {
      const explanations = opts.medicines.map((m) => localExplainOne(m));
      return { explanations, usedLocalDataset: true };
    }
    // Vision task with local dataset
    return { documentType: "unreadable", lines: [], warnings: [], usedLocalDataset: true };
  }

  // API mode — Gemini or fallback provider
  if (!opts.schema) {
    throw new LLMUnavailableError(`No schema for task "${opts.task}"`, {
      code: "unknown_task",
      retryable: false,
    });
  }

  const primary = buildPrimaryProvider(opts.apiKey);
  const fallback = buildFallbackProvider();

  const providers: Array<{ name: string; fn: GeminiProvider | FallbackProvider; apiKey: string | undefined }> = [];
  if (primary.provider) providers.push({ name: "gemini", fn: primary.provider, apiKey: primary.apiKey });
  if (fallback.provider) providers.push({ name: "fallback", fn: fallback.provider, apiKey: fallback.apiKey });

  if (providers.length === 0) {
    throw new LLMUnavailableError(
      "No AI provider configured. Set GEMINI_API_KEY (and optionally FALLBACK_PROVIDER).",
      { code: "no_provider", retryable: false }
    );
  }

  let lastError: unknown = null;

  for (const p of providers) {
    let attempts = 0;
    const maxAttempts = p.name === "gemini" ? 2 : 1;

    while (attempts < maxAttempts) {
      attempts += 1;
      try {
        const structured = opts.task === "vision" || opts.task === "extract";
        const raw = await p.fn.call({
          system: opts.system,
          prompt: opts.prompt,
          imageBase64: opts.imageBase64,
          structured,
        });

        const unsafeReason = checkSafetyGuard(raw);
        if (unsafeReason) {
          throw new Error(`Safety guard rejected output (matched: ${unsafeReason})`);
        }

        const parsed = parseAndValidate(raw, opts.schema!);
        return parsed;
      } catch (err) {
        lastError = err;
        if (err instanceof LLMUnavailableError) throw err;

        const transient = isTransientError(err);
        const jsonErr = isJsonError(err);
        const safetyErr = err instanceof Error && err.message.includes("Safety guard rejected");
        const canRetry = attempts < maxAttempts && (transient || jsonErr || safetyErr);
        if (canRetry) continue;
        break;
      }
    }
  }

  throw new LLMUnavailableError(
    lastError instanceof Error ? `AI service unavailable: ${lastError.message}` : "AI service unavailable.",
    { code: "all_providers_failed", retryable: true, details: lastError }
  );
}

/* ---------- END ---------- */