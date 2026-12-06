import { describe, expect, test } from "vitest";
import { matchBrand, matchAll } from "@/lib/matcher";

describe("matcher", () => {
  test("exact match", () => {
    const result = matchBrand({ brandName: "Dolo 650" });
    expect(result.brandName).toBe("Dolo 650");
    expect(result.datasetMatch).toBe(true);
  });

  test("real typo 'Dolo650' still fuzzy-matches", () => {
    const result = matchBrand({ brandName: "Dolo650" });
    expect(result.datasetMatch).toBe(true);
  });

  test("real typo 'Dollo 650' still fuzzy-matches", () => {
    const result = matchBrand({ brandName: "Dollo 650" });
    expect(result.datasetMatch).toBe(true);
  });

  test("strength suffix 'Dolo 650mg' still fuzzy-matches", () => {
    const result = matchBrand({ brandName: "Dolo 650mg" });
    expect(result.datasetMatch).toBe(true);
  });

  test("strength disambiguation via strength param", () => {
    const result = matchBrand({ brandName: "Dolo 650", strength: "650mg" });
    expect(result.datasetMatch).toBe(true);
  });

  test("stripped words 'Dolo 650 mg' still fuzzy-matches", () => {
    const result = matchBrand({ brandName: "Dolo 650 mg" });
    expect(result.datasetMatch).toBe(true);
  });

  test("nonsense word returns not_found", () => {
    const result = matchBrand({ brandName: "Xyz123" });
    expect(result.brandName).toBe("Xyz123");
    expect(result.datasetMatch).toBe(false);
    expect(result.note).toBe("We could not find this medicine in our dataset.");
  });

  test("matchAll maps multiple lines", () => {
    const results = matchAll([
      { brandName: "Dolo 650", strength: "650mg" },
      { brandName: "Xyz123" },
    ]);
    expect(results.length).toBe(2);
    expect(results[0].datasetMatch).toBe(true);
    expect(results[1].datasetMatch).toBe(false);
  });
});
