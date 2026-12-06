import { describe, expect, test } from "vitest";
import { findInteractions } from "@/lib/interactions";
import { matchBrand } from "@/lib/matcher";

describe("interactions", () => {
  test("known dangerous pair detected (NSAID + anticoagulant)", () => {
    const ibuprofen = matchBrand({ brandName: "Brufen 400mg", strength: "400mg", dosageForm: "Tablet" });
    const warfarin = matchBrand({ brandName: "Warfarin 5mg", strength: "5mg", dosageForm: "Tablet" });
    const warnings = findInteractions([ibuprofen, warfarin]);
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0].severity).toBe("major");
    expect(warnings[0].advice).toContain("ask your doctor or pharmacist");
  });

  test("unrelated pair clean (paracetamol + cetirizine)", () => {
    const paracetamol = matchBrand({ brandName: "Paracetamol 500mg" });
    const cetirizine = matchBrand({ brandName: "Cetirizine 10mg" });
    const warnings = findInteractions([paracetamol, cetirizine]);
    expect(warnings.length).toBe(0);
  });

  test("duplicate paracetamol across brands detected", () => {
    const para1 = matchBrand({ brandName: "Dolo 650" });
    const para2 = matchBrand({ brandName: "Calpol 500" });
    const warnings = findInteractions([para1, para2]);
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0].severity).toBe("moderate");
    expect(warnings[0].why).toContain("paracetamol");
  });

  test("same NSAID pair detected (ibuprofen + diclofenac)", () => {
    const ibuprofen = matchBrand({ brandName: "Brufen 400mg" });
    const diclofenac = matchBrand({ brandName: "Voltaren 50mg" });
    const warnings = findInteractions([ibuprofen, diclofenac]);
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings[0].severity).toBe("major");
  });

  test("same NSAID pair detected (ibuprofen + naproxen)", () => {
    const ibuprofen = matchBrand({ brandName: "Brufen 400mg" });
    const naproxen = matchBrand({ brandName: "Naprosyn 250mg" });
    const warnings = findInteractions([ibuprofen, naproxen]);
    expect(warnings.length).toBeGreaterThan(0);
  });

  test("same NSAID pair detected (diclofenac + naproxen)", () => {
    const diclofenac = matchBrand({ brandName: "Voltaren 50mg" });
    const naproxen = matchBrand({ brandName: "Naprosyn 250mg" });
    const warnings = findInteractions([diclofenac, naproxen]);
    expect(warnings.length).toBeGreaterThan(0);
  });

  test("deduplicates identical warnings", () => {
    const ibuprofen = matchBrand({ brandName: "Brufen 400mg" });
    const diclofenac = matchBrand({ brandName: "Voltaren 50mg" });
    const ibuprofen2 = matchBrand({ brandName: "Brufen 200mg" });
    const warnings = findInteractions([ibuprofen, diclofenac, ibuprofen2]);
    // Should deduplicate
    const uniquePairs = new Set(warnings.map(w => w.medicines.sort().join("|")));
    expect(warnings.length).toBe(uniquePairs.size);
  });
});