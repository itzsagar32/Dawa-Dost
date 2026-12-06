import { describe, expect, test } from "vitest";
import { rateLimit } from "@/lib/rateLimit";

describe("rateLimit", () => {
  test("allows under the limit", () => {
    const state1 = rateLimit("1.1.1.1");
    expect(state1.allowed).toBe(true);
    expect(state1.remaining).toBeGreaterThanOrEqual(29);
  });

  test("blocks over the limit", () => {
    // First request
    rateLimit("1.1.1.1");
    // 31st request should be blocked
    const state31 = rateLimit("1.1.1.1");
    expect(state31.allowed).toBe(false);
    expect(state31.remaining).toBe(0);
  });
});