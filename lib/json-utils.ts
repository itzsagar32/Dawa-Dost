/**
 * lib/json-utils.ts — JSON extraction and validation helpers.
 * Splits JSON fences or finds the first JSON object/array in a string.
 */

import { z } from "zod";

/**
 * Extract the JSON payload from a raw string.
 * Handles fenced code blocks (```json ... ```) and
 * finds the first JSON object or array if not fenced.
 */
export function extractJsonPayload(raw: string): string {
  let text = raw.trim();

  const fenceMatch = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }

  // Find the first JSON object or array
  const start = Math.min(
    text.indexOf("{") === -1 ? Infinity : text.indexOf("{"),
    text.indexOf("[") === -1 ? Infinity : text.indexOf("[")
  );
  if (start !== Infinity) {
    const end = text.lastIndexOf(start === text.indexOf("{") ? "}" : "]");
    if (end !== -1 && end > start) {
      return text.slice(start, end + 1);
    }
  }

  return text;
}

/**
 * Parse a JSON string and validate against a zod schema.
 * Throws a JSON parse error or schema validation error.
 */
export function parseAndValidate(raw: string, schema: z.ZodSchema<any>): any {
  const text = extractJsonPayload(raw);
  const parsed = JSON.parse(text);
  return schema.parse(parsed);
}