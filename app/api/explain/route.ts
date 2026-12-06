/**
 * app/api/explain/route.ts — Plain-language medicine explanation.
 *
 * Input: one or more matched medicines (brand + composition from dataset only)
 * plus the target language (en / hi / bn).
 *
 * Calls lib/llm.ts (task: "text", lighter/cheaper model) with a strict
 * system prompt. Composition and price come ONLY from the dataset; the LLM
 * only explains and never invents price or availability.
 *
 * Results are cached in memory by compositionKey+language so repeat calls
 * are instant and cheap. Calls for multiple medicines run in parallel
 * (Promise.all).
 *
 * SECURITY: No request body is ever logged.
 * Rate limited per IP via lib/rateLimit to protect the API key.
 */

import { NextResponse } from "next/server";
import { callLLM, LLMUnavailableError } from "@/lib/llm";
import { rateLimit } from "@/lib/rateLimit";
import { explainSchema } from "@/lib/schemas";
import type { Explanation } from "@/lib/schemas";

interface ExplainInput {
  brandName: string;
  composition: string;
  compositionKey?: string;
}

interface ExplainRequest {
  medicines: ExplainInput[];
  lang: "en" | "hi" | "bn";
}

const explainCache = new Map<string, Explanation>();

function cacheKey(compositionKey: string | undefined, lang: string): string {
  return `${compositionKey ?? "unknown"}:${lang}`;
}

const SYSTEM_PROMPT = `
You are explaining medicines to a non-technical patient in India.
Use ONLY the composition provided below. Do not invent salts, strengths,
price, or availability. Do not claim anything about price or availability.
Use short, simple sentences at a class 8 reading level.
If you are unsure about any fact, omit it rather than guessing.
NEVER tell the user to start, stop, switch, or change any dose.
NEVER mention prices or costs.

Reply in the language requested by the user (English / Hindi / Bengali).
Return ONLY valid JSON matching the schema. No markdown fences, no extra text.
` as const;

function buildPrompt(input: ExplainInput, lang: string): string {
  const langLabel = { en: "English", hi: "Hindi", bn: "Bengali" }[lang] ?? "English";
  return `
Medicine to explain:
- Brand: ${input.brandName}
- Composition (from dataset only): ${input.composition}

Target language: ${langLabel}

Explain this medicine in plain language. Fields required:
- plainName: a simple name the patient can recognize
- usedFor: conditions it treats, in simple words (array)
- bodySystem: e.g. "Pain and fever", "Stomach and acid", "Heart and blood pressure"
- organs: organs or body systems it affects (array)
- howItWorks: 1 to 2 sentences
- pros: 2 to 4 advantages
- cons: 2 to 4 limitations
- commonSideEffects: array of common side effects
- callDoctorIf: when to call a doctor (array)
- takeWithFood: "before" | "after" | "with" | "any" | "unknown"
- cautions: e.g. alcohol, pregnancy, driving (array)

Reply in ${langLabel}.
` as const;
}
async function explainOne(
  input: ExplainInput,
  lang: string
): Promise<Explanation & { compositionKey?: string }> {
  const key = cacheKey(input.compositionKey, lang);

  const cached = explainCache.get(key);
  if (cached) {
    return { ...cached, compositionKey: input.compositionKey };
  }

  const result = await callLLM({
    task: "text",
    system: SYSTEM_PROMPT,
    prompt: buildPrompt(input, lang),
    schema: explainSchema,
    medicines: [input],
    lang,
    useLocalDataset: true,
  });

  const explanation: Explanation = result;
  explainCache.set(key, explanation);
  return { ...explanation, compositionKey: input.compositionKey };
}

export async function POST(req: Request): Promise<NextResponse> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("x-real-ip")?.trim()
    || "unknown";
  const limit = rateLimit(ip);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please try again later." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

  try {
    const body: ExplainRequest = await req.json();

    if (!body || !Array.isArray(body.medicines) || body.medicines.length === 0) {
      return NextResponse.json(
        { error: "medicines array is required" },
        { status: 400 }
      );
    }

    const lang = body.lang ?? "en";
    if (!["en", "hi", "bn"].includes(lang)) {
      return NextResponse.json({ error: "lang must be en, hi, or bn" }, { status: 400 });
    }

    const explanations = await Promise.all(
      body.medicines.map((m) => explainOne(m, lang))
    );

    return NextResponse.json({ explanations }, {
      headers: {
        "X-RateLimit-Remaining": String(limit.remaining),
        "X-RateLimit-Reset": String(limit.resetAt),
      },
    });
   } catch (err) {
    if (err instanceof LLMUnavailableError) {
      return NextResponse.json(
        { error: "llm_unavailable", message: err.message, code: err.code },
        { status: 429 }
      );
    }
    return NextResponse.json(
      { error: "Explanation failed. Please try again." },
      { status: 500 }
    );
  }
}


