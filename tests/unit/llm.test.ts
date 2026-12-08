// @vitest-environment node
/**
 * tests/unit/llm.test.ts
 * callLLM retry behaviour at the provider level (no real API key, no network).
 *
 * The Gemini provider is mocked so callLLM's internal retry logic can be
 * exercised directly:
 * - valid output passes
 * - invalid JSON is retried once then succeeds
 * - provider failure throws LLMUnavailableError (never silently falls back)
 */
import { describe, expect, test, vi, beforeEach } from "vitest";
import { callLLM, LLMUnavailableError } from "@/lib/llm";

const mockCall = vi.hoisted(() => vi.fn());

vi.mock("@/lib/providers/gemini", () => ({
  GeminiProvider: vi.fn(function GeminiProviderMock(this: { call: typeof mockCall }) {
    this.call = mockCall;
  }),
}));

import type { ExtractResult } from "@/lib/schemas";
import { extractSchema } from "@/lib/schemas";

const VALID: ExtractResult = {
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
      confidence: 0.9,
      notes: "ok",
    },
  ],
  warnings: [],
};

beforeEach(() => {
  mockCall.mockReset();
  delete process.env.GEMINI_API_KEY;
  delete process.env.FALLBACK_API_KEY;
  delete process.env.DEMO_MODE;
});

describe("callLLM provider-level retry", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
  });

  test("valid mocked output passes through", async () => {
    mockCall.mockResolvedValue(JSON.stringify(VALID));
    const result = await callLLM({
      task: "vision",
      system: "sys",
      prompt: "prompt",
      imageBase64: "data:image/jpeg;base64,abc",
      schema: extractSchema,
    });
    expect(result.documentType).toBe("prescription");
    expect(mockCall).toHaveBeenCalledTimes(1);
  });

  test("invalid JSON is retried once, then succeeds", async () => {
    mockCall
      .mockRejectedValueOnce(new Error("invalid json: unexpected token"))
      .mockResolvedValueOnce(JSON.stringify(VALID));
    const result = await callLLM({
      task: "vision",
      system: "sys",
      prompt: "prompt",
      imageBase64: "data:image/jpeg;base64,abc",
      schema: extractSchema,
    });
    expect(result.documentType).toBe("prescription");
    // First attempt failed JSON, second attempt succeeded.
    expect(mockCall).toHaveBeenCalledTimes(2);
  });

  test("provider failure throws clean error, never silently returns sample data", async () => {
    mockCall.mockRejectedValue(new Error("503 Service Unavailable"));
    await expect(
      callLLM({
        task: "vision",
        system: "sys",
        prompt: "prompt",
        imageBase64: "data:image/jpeg;base64,abc",
        schema: extractSchema,
      })
    ).rejects.toBeInstanceOf(LLMUnavailableError);
    // Two attempts (gemini maxAttempts = 2), then failure — no sample fallback.
    expect(mockCall).toHaveBeenCalledTimes(2);
  });
});
