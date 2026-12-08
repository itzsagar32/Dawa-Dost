/**
 * lib/types.ts — Shared TypeScript types used across modules.
 * Single source of truth for data shapes.
 */

import { z } from "zod";
import type { TaskName } from "./schemas";

/* ---------- Dataset row types ---------- */

export interface MedicineRow {
  brand: string;
  compositionKey: string;
  priceApprox: number;
  packSize: string | null;
}

export interface JanAushadhiRow extends MedicineRow {
  url?: string;
}

export interface CompositionRecord {
  salts: string[];
  strengths: string[];
  form: string;
}

/* Parsed row with expanded composition fields */
export interface ParsedMedicineRow extends MedicineRow {
  salt: string;
  strength: string;
  form: string;
  janAushadhi: boolean;
}

export interface ParsedJanAushadhiRow extends JanAushadhiRow {
  salt: string;
  strength: string;
  form: string;
}

/* Full dataset shape */
export interface Dataset {
  medicines: MedicineRow[];
  janaushadhi: JanAushadhiRow[];
  compositions: Record<string, CompositionRecord>;
}

export interface ParsedDataset {
  medicines: ParsedMedicineRow[];
  janaushadhi: ParsedJanAushadhiRow[];
  compositions: Record<string, CompositionRecord>;
}

/* ---------- LLM types ---------- */

export interface CallLLMOptions {
  task: TaskName;
  system: string;
  prompt: string;
  imageBase64?: string;
  structured?: boolean;
  apiKey?: string;
  schema?: z.ZodSchema<any>;
  medicines?: Array<{ brandName: string; strength?: string; dosageForm?: string }>;
  lang?: string;
  useLocalDataset?: boolean;
}

export interface LLMProvider {
  call(args: {
    system: string;
    prompt: string;
    imageBase64?: string;
    structured?: boolean;
  }): Promise<string>;
}

export interface LLMErrorDetails {
  code: string;
  retryable: boolean;
  details?: unknown;
}

/* ---------- Safety types ---------- */

export interface SafetyGuardResult {
  safe: boolean;
  matchedPattern?: string;
}