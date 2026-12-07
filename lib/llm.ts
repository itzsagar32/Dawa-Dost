/**
 * lib/llm.ts — the ONLY file allowed to call an AI provider.
 *
 * callLLM supports two modes:
 *  - useLocalDataset: true  → fully offline, uses dataset JSON files loaded via data-loader.
 *  - useLocalDataset: false → uses Gemini (or fallback) via API.
 */

import { z, ZodSchema } from "zod";
import { GeminiProvider } from "./providers/gemini";
import { FallbackProvider } from "./providers/fallback";
import { TaskName, taskSchemas } from "./schemas";

const UNSAFE_OUTPUT_PATTERNS = [
  /\b(rs|rupee|₹|price|cost|expensive|cheap|affordable|money|paid)\b/i,
  /\b(take more|take less|increase|decrease|double|half dose|higher dose|lower dose)\b/i,
  /\b(stop taking|start taking|don.t take|do not take|switch to|change to|discontinue)\b/i,
];

export function checkSafetyGuard(raw: string): string | null {
  const lower = raw.toLowerCase();
  for (const pattern of UNSAFE_OUTPUT_PATTERNS) {
    const match = lower.match(pattern);
    if (match) return match[0];
  }
  return null;
}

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

interface LLMProvider {
  call(args: {
    system: string;
    prompt: string;
    imageBase64?: string;
    structured?: boolean;
  }): Promise<string>;
}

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

function buildPrimaryProvider(apiKeyOverride?: string): LLMProvider | null {
  const apiKey = apiKeyOverride || getEnv("GEMINI_API_KEY");
  const model = getEnv("GEMINI_MODEL_TEXT") || getEnv("GEMINI_MODEL_VISION") || "gemini-2.0-flash";
  if (!apiKey) return null;
  return new GeminiProvider({ apiKey, model });
}

function buildFallbackProvider(): LLMProvider | null {
  const provider = getEnv("FALLBACK_PROVIDER");
  const apiKey = getEnv("FALLBACK_API_KEY");
  const model = getEnv("FALLBACK_MODEL");
  if (!provider || !apiKey) return null;
  return new FallbackProvider({ apiKey, model });
}

/* ---------- LOCAL DATASET MODE ---------- */

let medicineRows: Array<{
  brand: string;
  compositionKey: string;
  priceApprox: number;
  packSize: string | null;
  salt: string;
  strength: string;
  form: string;
  janAushadhi: boolean;
}> = [];

let janRows: Array<{
  brand: string;
  compositionKey: string;
  priceApprox: number;
  packSize: string | null;
  salt: string;
  strength: string;
  form: string;
}> = [];

/* Parse compositionKey like "paracetamol:500mg|tablet" into salt/strength/form */
function parseCompositionKey(key: string): { salt: string; strength: string; form: string } {
  // Format: "salt:strength|form" or "salt1:str1+salt2:str2|form"
  const [saltsPart, form] = key.split("|");
  const salts = saltsPart.split("+");
  const firstSalt = salts[0];
  const [salt, strength] = firstSalt.split(":");
  return { salt: salt ?? "", strength: strength ?? "", form: form ?? "" };
}

/* Lazy loader: called the first time local dataset is needed. */
async function ensureLocalDatasetLoaded(): Promise<void> {
  if (medicineRows.length > 0) return; // already loaded
  try {
    const { loadData } = await import("./data-loader");
    const data = await loadData();

    // Expand compact format to include parsed salt/strength/form
    medicineRows = (data.medicines ?? []).map((m) => ({
      ...m,
      ...parseCompositionKey(m.compositionKey),
      janAushadhi: false,
    }));

    janRows = (data.janaushadhi ?? []).map((j) => ({
      ...j,
      ...parseCompositionKey(j.compositionKey),
    }));
  } catch {
    // If data-loader fails (e.g. client-side), keep arrays empty.
  }
}

/* Simple matching using built-in includes */
function matchBrandLocally(brandName: string, strength?: string, dosageForm?: string) {
  // Ensure data is loaded before searching
  // (Runs once on server; on client the arrays stay empty.)
  (void ensureLocalDatasetLoaded()) /* fire-and-forget, ok for SSR init */;

  // Direct match on brand
  const direct = medicineRows.find((m) => m.brand === brandName);
  if (direct) {
    const jan = findJanAushadhiLocally(direct.salt, direct.strength, direct.form);
    return {
      brandName,
      datasetMatch: true,
      composition: direct.compositionKey,
      priceApprox: direct.priceApprox,
      janAushadhi: direct.janAushadhi || Boolean(jan),
      note: jan ? "A Jan Aushadhi generic is available for this composition." : undefined,
    };
  }

  // Fuzzy match: check if brand contains salt/strength
  for (const m of medicineRows) {
    if (brandName.toLowerCase().includes(m.salt.toLowerCase())) {
      const jan = findJanAushadhiLocally(m.salt, m.strength, m.form);
      return {
        brandName,
        datasetMatch: true,
        composition: m.compositionKey,
        priceApprox: m.priceApprox,
        janAushadhi: m.janAushadhi || Boolean(jan),
        note: jan ? "A Jan Aushadhi generic is available for this composition." : undefined,
      };
    }
  }

  return {
    brandName,
    datasetMatch: false,
    composition: brandName,
    priceApprox: undefined,
    janAushadhi: false,
    note: "We could not find this medicine in our dataset.",
  };
}

function findJanAushadhiLocally(salt: string, strength: string, form: string) {
  return janRows.find(
    (j) => normalize(j.salt) === normalize(salt) && normalize(j.strength) === normalize(strength) && normalize(j.form) === normalize(form)
  );
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "").trim();
}

/* Simple local explanation template */
function localExplainOne(input: { brandName: string; composition?: string }) {
  return {
    plainName: input.brandName,
    usedFor: ["As directed by your doctor"],
    bodySystem: "Unknown",
    organs: [],
    howItWorks: "This medicine is listed in the dataset.",
    pros: ["Listed in dataset"],
    cons: ["No detailed information available"],
    commonSideEffects: ["Consult your doctor or pharmacist"],
    callDoctorIf: ["If you have questions about this medicine"],
    takeWithFood: "any",
    cautions: ["Consult your doctor"],
  };
}

/* ---------- PUBLIC API ---------- */

export interface CallLLMOptions {
  task: TaskName;
  system: string;
  prompt: string;
  imageBase64?: string;
  structured?: boolean;
  apiKey?: string;
  schema?: ZodSchema<any>;
  medicines?: Array<{ brandName: string; strength?: string; dosageForm?: string }>;
  lang?: string;
  useLocalDataset?: boolean;
}

export async function callLLM(opts: CallLLMOptions): Promise<any> {
  // Local dataset mode
  if (opts.useLocalDataset) {
    if (opts.task === "text" && opts.medicines) {
      const explanations = opts.medicines.map((m) => localExplainOne(m));
      return { explanations, usedLocalDataset: true };
    }
    // Vision task with local dataset: we don't have OCR locally on server
    // (Tesseract is browser-only), so return empty result.
    return { documentType: "unreadable", lines: [], warnings: [], usedLocalDataset: true };
  }

  // API mode
  const schema = opts.schema ?? taskSchemas[opts.task];
  if (!schema) {
    throw new LLMUnavailableError(`No schema for task "${opts.task}"`, {
      code: "unknown_task",
      retryable: false,
    });
  }

  const primary = buildPrimaryProvider(opts.apiKey);
  const fallback = buildFallbackProvider();

  const providers: Array<{ name: string; fn: LLMProvider }> = [];
  if (primary) providers.push({ name: "gemini", fn: primary });
  if (fallback) providers.push({ name: "fallback", fn: fallback });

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

        const parsed = parseAndValidate(raw, schema);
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

/* ---------- HELPER FUNCTIONS ---------- */

function parseAndValidate(raw: string, schema: ZodSchema<any>): any {
  let text = raw.trim();

  const fenceMatch = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  } else {
    const start = Math.min(
      text.indexOf("{") === -1 ? Infinity : text.indexOf("{"),
      text.indexOf("[") === -1 ? Infinity : text.indexOf("[")
    );
    if (start !== Infinity) {
      const end = text.lastIndexOf(start === text.indexOf("{") ? "}" : "]");
      if (end !== -1 && end > start) {
        text = text.slice(start, end + 1);
      }
    }
  }

  const parsed = JSON.parse(text);
  return schema.parse(parsed);
}