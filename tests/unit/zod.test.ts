import { describe, expect, test } from "vitest";
import { z } from "zod";

describe("zod schemas", () => {
  const matchItemSchema = z.object({
    brandName: z.string(),
    datasetMatch: z.boolean(),
    composition: z.string().optional(),
    priceApprox: z.number().optional(),
    janAushadhi: z.boolean().default(false),
    janAushadhiSlug: z.string().optional(),
    janAushadhiUrl: z.string().optional(),
    note: z.string().optional(),
  });

  const matchSchema = z.object({
    matches: z.array(matchItemSchema).min(1),
  });

  test("matchItem validates correctly", () => {
    const valid = matchItemSchema.parse({
      brandName: "Paracetamol",
      datasetMatch: true,
      composition: "Paracetamol 500mg",
      priceApprox: 5,
      janAushadhi: true,
      janAushadhiSlug: "paracetamol-tablets-ip-500-mg",
      janAushadhiUrl: "https://example.com",
      note: "Available as Jan Aushadhi generic",
    });
    expect(valid.brandName).toBe("Paracetamol");
  });

  test("matchSchema validates array", () => {
    const valid = matchSchema.parse({ matches: [{ brandName: "Test", datasetMatch: true }] });
    expect(valid.matches.length).toBe(1);
  });

  test("invalid payload missing datasetMatch fails", () => {
    try {
      matchItemSchema.parse({ brandName: "Test" });
      expect(true).toBe(false);
    } catch (e: any) {
      expect(e).toBeInstanceOf(z.ZodError);
    }
  });

  test("invalid payload missing brandName fails", () => {
    try {
      matchItemSchema.parse({ datasetMatch: true });
      expect(true).toBe(false);
    } catch (e: any) {
      expect(e).toBeInstanceOf(z.ZodError);
    }
  });
});