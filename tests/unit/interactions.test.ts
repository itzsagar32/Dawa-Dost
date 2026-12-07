import { describe, expect, test } from "vitest";
import { findInteractions } from "@/lib/interactions";
import { matchBrand } from "@/lib/matcher";

describe("interactions", () => {
  test("unrelated pair clean (paracetamol + cetirizine)", { timeout: 20000 }, () => {
    const paracetamol = matchBrand({ brandName: "Paracetamol 500mg" });
    const cetirizine = matchBrand({ brandName: "Cetirizine 10mg" });
    const warnings = findInteractions([paracetamol, cetirizine]);
    expect(warnings.length).toBe(0);
  });

  test("duplicate paracetamol across brands detected", { timeout: 20000 }, () => {
    const para1 = matchBrand({ brandName: "Dolo 650" });
    const para2 = matchBrand({ brandName: "Calpol 500" });
    const warnings = findInteractions([para1, para2]);
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0].severity).toBe("moderate");
    expect(warnings[0].why).toContain("paracetamol");
  });

  test("paracetamol + paracetamol syrup detected (same salt, different form)", { timeout: 20000 }, () => {
    const para1 = matchBrand({ brandName: "Dolo 650" });
    const para2 = matchBrand({ brandName: "Calpol 250mg/5ml Syrup" });
    const warnings = findInteractions([para1, para2]);
    expect(warnings.length).toBeGreaterThan(0);
  });

  test("deduplicates identical warnings", { timeout: 20000 }, () => {
    const para1 = matchBrand({ brandName: "Dolo 650" });
    const para2 = matchBrand({ brandName: "Calpol 500" });
    const warnings = findInteractions([para1, para2, matchBrand({ brandName: "Crocin 500" })]);
    const uniquePairs = new Set(warnings.map(w => w.medicines.sort().join("|")));
    expect(warnings.length).toBe(uniquePairs.size);
  });

  test("empty list returns no warnings", () => {
    const warnings = findInteractions([]);
    expect(warnings.length).toBe(0);
  });
});