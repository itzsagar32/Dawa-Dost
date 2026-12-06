import { describe, expect, test } from "vitest";
import { checkSafetyGuard } from "@/lib/llm";

describe("safety guard", () => {
  test("rejects price-related output", () => {
    const result = checkSafetyGuard("The price is ₹500");
    expect(result).toBe("price");
  });

  test("rejects dose change output", () => {
    const result = checkSafetyGuard("Take 10mg more than the previous dose");
    expect(result).toBe("take more");
  });

  test("rejects stop/start output", () => {
    const result = checkSafetyGuard("Stop taking this medicine and start a new one");
    expect(result).toBe("stop taking");
  });

  test("rejects 'rs' (rupee) pattern", () => {
    const result = checkSafetyGuard("This is rs 500");
    expect(result).toBe("rs");
  });

  test("allows normal text", () => {
    const result = checkSafetyGuard("This is a normal description of the medicine");
    expect(result).toBeNull();
  });

  test("case insensitive", () => {
    const result = checkSafetyGuard("PRICE is ₹500");
    expect(result).toBe("price");
  });