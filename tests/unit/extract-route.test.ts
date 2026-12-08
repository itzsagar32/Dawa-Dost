// @vitest-environment node
/**
 * tests/unit/extract-route.test.ts
 * /api/extract route tests.
 *
 * callLLM is mocked so no real API key or network is needed.
 * Covers: demo mode (sample, zero provider calls), live mode (valid output
 * passes; provider failure returns a clean error, never silently sample
 * data), and route validation (400/413/429).
 */
import { describe, expect, test, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/extract/route";

const mockCallLLM = vi.hoisted(() => vi.fn());

// Mock the LLM module so the route never reaches a real provider.
vi.mock("@/lib/llm", () => ({
  callLLM: mockCallLLM,
  LLMUnavailableError: class LLMUnavailableError extends Error {
    public readonly code: string;
    public readonly retryable: boolean;
    public readonly details?: unknown;
    constructor(
      message: string,
      opts?: { code?: string; retryable?: boolean; details?: unknown }
    ) {
      super(message);
      this.name = "LLMUnavailableError";
      this.code = opts?.code ?? "llm_unavailable";
      this.retryable = opts?.retryable ?? false;
      this.details = opts?.details;
      Object.setPrototypeOf(this, LLMUnavailableError.prototype);
    }
  },
}));

import { LLMUnavailableError } from "@/lib/llm";

const VALID_RESULT = {
  documentType: "prescription" as const,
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

function makeReq(body: unknown, ip = "127.0.0.1"): Request {
  return new Request("http://localhost/api/extract", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  mockCallLLM.mockReset();
  delete process.env.GEMINI_API_KEY;
  delete process.env.FALLBACK_API_KEY;
  delete process.env.DEMO_MODE;
});

describe("/api/extract demo mode", () => {
  test("returns the sample extraction and makes zero provider calls", async () => {
    // No keys configured -> demo mode.
    const res = await POST(makeReq({ imageBase64: "data:image/jpeg;base64,abc" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.lines.length).toBe(3);
    expect(body.warnings[0]).toContain("Demo mode: AI reading is switched off");
    expect(mockCallLLM).not.toHaveBeenCalled();
  });
});

describe("/api/extract live mode", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
  });

  test("valid mocked output passes through", async () => {
    mockCallLLM.mockResolvedValue(VALID_RESULT);
    const res = await POST(makeReq({ imageBase64: "data:image/jpeg;base64,abc" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.documentType).toBe("prescription");
    expect(body.lines[0].brand).toBe("Paracetamol");
    expect(mockCallLLM).toHaveBeenCalledTimes(1);
  });

  test("provider failure returns a clean error, never silently sample data", async () => {
    mockCallLLM.mockRejectedValue(
      new LLMUnavailableError("503 Service Unavailable", {
        code: "all_providers_failed",
        retryable: true,
      })
    );
    const res = await POST(makeReq({ imageBase64: "data:image/jpeg;base64,abc" }));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBeDefined();
    expect(body.lines).toBeUndefined();
    // Never falls back to sample data (no demo warning in an error response).
    expect(JSON.stringify(body)).not.toContain("Demo mode: AI reading is switched off");
    expect(mockCallLLM).toHaveBeenCalledTimes(1);
  });
});

describe("/api/extract validation", () => {
  // Stay in demo mode so allowed requests return 200 without calling a provider.
  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.FALLBACK_API_KEY;
    delete process.env.DEMO_MODE;
  });

  test("invalid body returns 400", async () => {
    const res = await POST(makeReq({}));
    expect(res.status).toBe(400);
  });

  test("wrong MIME returns 400", async () => {
    const res = await POST(
      makeReq({ imageBase64: "data:image/gif;base64,abc" }),
    );
    expect(res.status).toBe(400);
  });

  test("oversized payload returns 413", async () => {
    const huge = "data:image/jpeg;base64," + "A".repeat(7_000_000);
    const res = await POST(makeReq({ imageBase64: huge }));
    expect(res.status).toBe(413);
  });

  test("rate limit returns 429 after 30 requests from the same IP", async () => {
    const ip = "rate-limit-ip";
    const statuses: number[] = [];
    for (let i = 0; i < 31; i++) {
      const res = await POST(
        makeReq({ imageBase64: "data:image/jpeg;base64,abc" }, ip)
      );
      statuses.push(res.status);
    }
    // First 30 allowed (demo mode returns 200), 31st blocked.
    expect(statuses.slice(0, 30).every((s) => s === 200)).toBe(true);
    expect(statuses[30]).toBe(429);
  });
});
