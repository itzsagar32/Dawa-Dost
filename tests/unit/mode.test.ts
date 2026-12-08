import { describe, expect, test } from "vitest";
import { isDemoMode } from "@/lib/mode";

function env(vars: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(vars)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

describe("isDemoMode", () => {
  test("returns true when no API keys are configured", () => {
    env({ DEMO_MODE: undefined, GEMINI_API_KEY: undefined, FALLBACK_API_KEY: undefined });
    expect(isDemoMode()).toBe(true);
  });

  test("returns true when DEMO_MODE=true even with a key present", () => {
    env({ DEMO_MODE: "true", GEMINI_API_KEY: "abc", FALLBACK_API_KEY: undefined });
    expect(isDemoMode()).toBe(true);
  });

  test("returns false when a key is set and DEMO_MODE is not true", () => {
    env({ DEMO_MODE: undefined, GEMINI_API_KEY: "abc", FALLBACK_API_KEY: undefined });
    expect(isDemoMode()).toBe(false);
  });
});
