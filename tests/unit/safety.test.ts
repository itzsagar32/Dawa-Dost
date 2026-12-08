import { describe, expect, test } from "vitest";
import { checkSafetyGuard } from "@/lib/safety";

describe("safety guard", () => {
  test("rejects output mentioning a price", () => {
    const result = checkSafetyGuard("The price is ₹500");
    expect(result).toBe("price");
  });

  test("rejects output mentioning a dose change", () => {
    const result = checkSafetyGuard("Take more than the previous dose");
    expect(result).toBe("take more");
  });

  test("rejects output with stop/start", () => {
    const result = checkSafetyGuard("Stop taking this medicine and start a new one");
    expect(result).toBe("stop taking");
  });

  test("allows normal text", () => {
    const result = checkSafetyGuard("This is a normal description of the medicine");
    expect(result).toBeNull();
  });

  test("case insensitive price rejection", () => {
    const result = checkSafetyGuard("PRICE is ₹500");
    expect(result).toBe("price");
  });
});