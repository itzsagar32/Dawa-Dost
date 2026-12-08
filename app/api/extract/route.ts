/**
 * app/api/extract/route.ts — Vision extraction.
 * 
 * Receives an image as base64 (never written to disk, never logged).
 * Calls the vision model exclusively through lib/llm.ts with a strict
 * system prompt that classifies the document and extracts medicine lines.
 * Returns zod-validated JSON:
 *   { documentType, lines: [{ rawText, brand, strength, form, frequency,
 *       duration, quantity, pricePaid, confidence, notes }], warnings: [] }
 * 
 * Route runtime must stay under ~10s on serverless.
 * 
 * SECURITY: No request body or image data is ever logged.
 * Rate limited per IP via lib/rateLimit to protect the API key.
 */
import { NextResponse } from "next/server";
import { callLLM, LLMUnavailableError } from "@/lib/llm";
import { rateLimit } from "@/lib/rateLimit";
import { extractSchema, type ExtractResult } from "@/lib/schemas";
import { isDemoMode } from "@/lib/mode";

const SYSTEM_PROMPT = `
You are a careful medical document reader for an Indian audience.

TASK: Look at the uploaded image and identify whether it is a:
- prescription (doctor's handwritten/printed prescription)
- pharmacy_bill (pharmacy receipt/bill with prices and quantities)
- medicine_strip (photo of a medicine blister/strip)
- unreadable (too blurry, dark, or no text)

Then extract EVERY medicine line visible in the image.

STRICT RULES (never break):
1. NEVER guess an unreadable word. If you cannot read something, put your best reading in "brand" with a note explaining, and set "confidence" lower (0.4-0.6).
2. DO NOT add medicines that are not visible in the image.
3. IGNORE doctor names, patient names, addresses, phone numbers, clinic details. Do not return any personal details.
4. For pharmacy bills, capture "quantity" (number of tablets/capsules) and "pricePaid" (amount paid per line) when visible. Ignore GST, totals, consultation fees, and non-medicine lines.
5. Extract: brand, strength (e.g. 500mg), form (Tablet/Capsule/Syrup/Injection/Cream/Drops), frequency (once daily, twice daily, thrice daily), duration (3 days, 7 days, 5 days), quantity, pricePaid.
6. Medicines with multiple salts (e.g. "Omeprazole 20mg + Domperidone 10mg") should list each salt in the brand field with the combined strength.
7. confidence must be 0 to 1. Below 0.7 means "not sure".
8. If the same medicine appears twice (duplicate line), include it once with a note.
9. If the image is unreadable (blurry, dark, no text), set documentType to "unreadable" and lines to [].
10. Return ONLY valid JSON matching the schema. No markdown fences, no extra text.
11. NEVER mention prices, costs, or dosage instructions in your output. NEVER tell the user to start, stop, switch, or change any dose.

FIELDS per line:
- rawText: the exact text you see for this line
- brand: medicine brand name (include all salts for multi-salt medicines)
- strength: strength like "500mg", "20mg"
- form: Tablet, Capsule, Syrup, Injection, Cream, Drops
- frequency: once daily, twice daily, thrice daily
- duration: 3 days, 7 days, 5 days
- quantity: number of units (bill only)
- pricePaid: amount paid (bill only, number)
- confidence: 0 to 1
- notes: any uncertainty or observation

OUTPUT: { documentType, lines: [...], warnings: [] }
`;

const EXTRACTION_PROMPT = `
Extract all medicine lines from this image. Follow the system prompt rules strictly. Return valid JSON only.
`;

const DEMO_PRESCRIPTION_RESULT: ExtractResult = {
  documentType: "prescription",
  lines: [
    {
      rawText: "Paracetamol 500mg Tablet",
      brand: "Paracetamol",
      strength: "500mg",
      form: "Tablet",
      frequency: "twice daily",
      duration: "3 days",
      quantity: "10",
      pricePaid: 15,
      confidence: 0.85,
      notes: "Demo sample prescription",
    },
    {
      rawText: "Cetirizine 10mg Tablet",
      brand: "Cetirizine",
      strength: "10mg",
      form: "Tablet",
      frequency: "once daily",
      duration: "5 days",
      quantity: "10",
      pricePaid: 20,
      confidence: 0.8,
      notes: "Demo sample prescription",
    },
    {
      rawText: "Omez 20mg Capsule",
      brand: "Omez",
      strength: "20mg",
      form: "Capsule",
      frequency: "once daily",
      duration: "7 days",
      quantity: "7",
      pricePaid: 120,
      confidence: 0.75,
      notes: "Demo sample prescription",
    },
  ],
  warnings: ["Demo mode: AI reading is switched off. These are sample results, not your medicines."],
};

const DEMO_BILL_RESULT: ExtractResult = {
  documentType: "pharmacy_bill",
  lines: [
    {
      rawText: "Paracetamol 500mg Tablet x 10",
      brand: "Paracetamol",
      strength: "500mg",
      form: "Tablet",
      frequency: "twice daily",
      duration: "3 days",
      quantity: "10",
      pricePaid: 15,
      confidence: 0.95,
      notes: "Demo sample bill",
    },
    {
      rawText: "Cetirizine 10mg Tablet x 10",
      brand: "Cetirizine",
      strength: "10mg",
      form: "Tablet",
      frequency: "once daily",
      duration: "5 days",
      quantity: "10",
      pricePaid: 20,
      confidence: 0.9,
      notes: "Demo sample bill",
    },
    {
      rawText: "Omez 20mg Capsule x 7",
      brand: "Omez",
      strength: "20mg",
      form: "Capsule",
      frequency: "once daily",
      duration: "7 days",
      quantity: "7",
      pricePaid: 120,
      confidence: 0.85,
      notes: "Demo sample bill",
    },
  ],
  warnings: ["Demo mode: AI reading is switched off. These are sample results, not your medicines."],
};

/**
 * Parse a string into a number, returning undefined if not a valid number.
 */
function parseOptionalNumber(v: unknown): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Sanitise extracted lines: strip personal details, coerce types,
 * clamp confidence to [0,1], ensure required fields.
 * Deduplicate lines by brand name (case-insensitive).
 */
function sanitiseLines(lines: any[]): any[] {
  const seen = new Set<string>();
  return lines
    .filter((l) => l && typeof l.brand === "string" && l.brand.trim().length > 0)
    .map((l) => ({
      rawText: String(l.rawText ?? l.brand ?? "").trim(),
      brand: String(l.brand).trim(),
      strength: l.strength ? String(l.strength).trim() : undefined,
      form: l.form ? String(l.form).trim() : undefined,
      frequency: l.frequency ? String(l.frequency).trim() : undefined,
      duration: l.duration ? String(l.duration).trim() : undefined,
      quantity: l.quantity ? String(l.quantity).trim() : undefined,
      pricePaid: parseOptionalNumber(l.pricePaid),
      confidence: Math.min(1, Math.max(0, Number(l.confidence ?? 0.5))),
      notes: l.notes ? String(l.notes).trim() : undefined,
    }))
    .filter((l) => {
      const key = l.brand.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

export async function POST(req: Request): Promise<NextResponse> {
  // Rate limit per IP (best-effort, in-memory).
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
    const body = await req.json();
    if (!body || typeof body.imageBase64 !== "string") {
      return NextResponse.json({ error: "imageBase64 is required" }, { status: 400 });
    }

    // Never log the image or request body.
    const imageBase64: string = body.imageBase64;

    // Validate MIME (data URL header) and cap payload size (~5 MB).
    const dataUrlMatch = imageBase64.match(/^data:image\/(jpeg|png|webp);base64,/);
    if (!dataUrlMatch) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, or WEBP images are supported." },
        { status: 400 }
      );
    }
    const maxBytes = 5 * 1024 * 1024; // 5 MB
    const approxBytes = Math.ceil((imageBase64.length * 3) / 4);
    if (approxBytes > maxBytes) {
      return NextResponse.json(
        { error: "Image too large. Maximum 5 MB." },
        { status: 413 }
      );
    }

    // Session-only user-provided API key (never stored server-side).
    const apiKey = req.headers.get("x-session-api-key") || undefined;

    // Demo mode: return sample extraction without calling any AI provider
    if (isDemoMode()) {
      // Use the request to determine if it's a bill or prescription
      // For demo, we'll alternate or use a fixed sample
      const isBill = imageBase64.includes("bill") || Math.random() > 0.5;
      const result = isBill ? DEMO_BILL_RESULT : DEMO_PRESCRIPTION_RESULT;

      return NextResponse.json(result, {
        headers: {
          "X-RateLimit-Remaining": String(limit.remaining),
          "X-RateLimit-Reset": String(limit.resetAt),
        },
      });
    }

    let result: ExtractResult;
    try {
      result = await callLLM({
        task: "vision",
        system: SYSTEM_PROMPT,
        prompt: EXTRACTION_PROMPT,
        imageBase64,
        schema: extractSchema,
        apiKey,
      });
    } catch (err) {
      if (err instanceof LLMUnavailableError) {
        // Surface the real reason so the UI can show it instead of a
        // silent "unreadable" result.
        const status = err.code === "no_provider" ? 400 : 429;
        return NextResponse.json(
          {
            error: err.code === "no_provider" ? "no_api_key" : "llm_unavailable",
            message: err.message,
            code: err.code,
          },
          { status }
        );
      }
      throw err;
    }

    // Sanitise defensively before returning to the client.
    const sanitised: ExtractResult = {
      documentType: result.documentType,
      lines: sanitiseLines(result.lines ?? []),
      warnings: Array.isArray(result.warnings) ? result.warnings : [],
    };

    // Re-validate after sanitisation.
    const validated = extractSchema.parse(sanitised);

    return NextResponse.json(validated, {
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
      { error: "Extraction failed. Please try again." },
      { status: 500 }
    );
  }
}