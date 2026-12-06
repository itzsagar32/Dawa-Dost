import { z } from "zod";

/**
 * Every AI output must be validated with zod before the UI uses it.
 * These schemas describe the shape we expect from the LLM for each task.
 */

// A single extracted medicine line from a prescription/bill image
export const extractLineSchema = z.object({
  rawText: z.string().min(1, "rawText is required"),
  brand: z.string().min(1, "brand is required"),
  strength: z.string().optional(),
  form: z.string().optional(),
  frequency: z.string().optional(),
  duration: z.string().optional(),
  quantity: z.string().optional(),
  pricePaid: z.number().optional(),
  confidence: z.number().min(0).max(1),
  notes: z.string().optional(),
});

export type ExtractLine = z.infer<typeof extractLineSchema>;

// Extraction result: document type + list of medicine lines
export const extractSchema = z.object({
  documentType: z.enum([
    "prescription",
    "pharmacy_bill",
    "medicine_strip",
    "unreadable",
  ]),
  lines: z.array(extractLineSchema),
  warnings: z.array(z.string()),
});

export type ExtractResult = z.infer<typeof extractSchema>;

// Legacy medicine line (kept for backward compat with matcher)
export const medicineLineSchema = z.object({
  brandName: z.string().min(1, "Brand name is required"),
  strength: z.string().optional(),
  dosageForm: z.string().optional(),
  frequency: z.string().optional(),
  duration: z.string().optional(),
  confidence: z.number().min(0).max(1).default(0.5),
});

export type MedicineLine = z.infer<typeof medicineLineSchema>;

// Matching result: match each brand to dataset composition
export const matchItemSchema = z.object({
  brandName: z.string(),
  datasetMatch: z.boolean(),
  composition: z.string().optional(), // salts and strengths from dataset only
  priceApprox: z.number().optional(), // from dataset only
  janAushadhi: z.boolean().default(false),
  janAushadhiSlug: z.string().optional(),
  janAushadhiUrl: z.string().optional(),
  note: z.string().optional(),
});

export const matchSchema = z.object({
  matches: z.array(matchItemSchema),
});

export type MatchItem = z.infer<typeof matchItemSchema>;
export type MatchResult = z.infer<typeof matchSchema>;

// Explanation result: plain-language explanation of a matched composition
export const explainSchema = z.object({
  brandName: z.string(),
  composition: z.string(),
  plainName: z.string(),
  usedFor: z.array(z.string()).min(1),
  bodySystem: z.string(),
  organs: z.array(z.string()).min(1),
  howItWorks: z.string().min(1),
  pros: z.array(z.string()).min(2).max(4),
  cons: z.array(z.string()).min(2).max(4),
  commonSideEffects: z.array(z.string()),
  callDoctorIf: z.array(z.string()).min(1),
  takeWithFood: z.enum(["before", "after", "with", "any", "unknown"]),
  cautions: z.array(z.string()),
});

export type Explanation = z.infer<typeof explainSchema>;

// Substitute result: same salt, strength and form alternatives
export const substituteSchema = z.object({
  originalBrand: z.string(),
  composition: z.string(),
  substitutes: z.array(
    z.object({
      brandName: z.string(),
      priceApprox: z.number(),
      priceDifference: z.number(), // positive = cheaper than original
      janAushadhi: z.boolean(),
      buyLink: z.string().url(),
    })
  ),
});

export type Substitute = z.infer<typeof substituteSchema>;

// Schedule result: daily medicine schedule
export const scheduleItemSchema = z.object({
  brandName: z.string(),
  composition: z.string(),
  times: z.array(z.string()), // e.g. ["8:00 AM", "8:00 PM"]
  withFood: z.boolean().default(false),
  instructions: z.string(),
});

export const scheduleSchema = z.object({
  schedule: z.array(scheduleItemSchema),
});

export type ScheduleItem = z.infer<typeof scheduleItemSchema>;
export type ScheduleResult = z.infer<typeof scheduleSchema>;

// Union of all task schemas for validation dispatch
export const taskSchemas = {
  vision: extractSchema,
  extract: extractSchema,
  text: explainSchema,
  match: matchSchema,
  explain: explainSchema,
  substitute: substituteSchema,
  schedule: scheduleSchema,
} as const;

export type TaskName = keyof typeof taskSchemas;

/**
 * Convert a legacy MedicineLine (brandName, dosageForm, ...) into an
 * ExtractLine (brand, form, ...) shape used by the new extraction flow.
 */
export function medicineLineToExtractLine(
  line: MedicineLine
): ExtractLine {
  return {
    rawText: line.brandName + (line.strength ? ` ${line.strength}` : ""),
    brand: line.brandName,
    strength: line.strength,
    form: line.dosageForm,
    frequency: line.frequency,
    duration: line.duration,
    confidence: line.confidence,
    notes: undefined,
  };
}
