import { describe, expect, test } from "vitest";
import { buildScheduleItem, buildSchedule, flattenSchedule, hasUnknownFrequency } from "@/lib/schedule";

describe("schedule", () => {
  test("1-0-1 maps to morning and night", () => {
    const input = { brandName: "Paracetamol", composition: "paracetamol", frequency: "1-0-1" };
    const day = buildScheduleItem(input);
    expect(day.morning.medicines.length).toBe(1);
    expect(day.night.medicines.length).toBe(1);
    expect(day.afternoon.medicines.length).toBe(0);
    expect(day.evening.medicines.length).toBe(0);
  });

  test("BD (twice daily) maps to morning and night", () => {
    const input = { brandName: "Paracetamol", composition: "paracetamol", frequency: "BD" };
    const day = buildScheduleItem(input);
    expect(day.morning.medicines.length).toBe(1);
    expect(day.night.medicines.length).toBe(1);
  });

  test("TDS (thrice daily) maps to morning, afternoon, night", () => {
    const input = { brandName: "Paracetamol", composition: "paracetamol", frequency: "TDS" };
    const day = buildScheduleItem(input);
    expect(day.morning.medicines.length).toBe(1);
    expect(day.afternoon.medicines.length).toBe(1);
    expect(day.night.medicines.length).toBe(1);
  });

  test("HS (at night) maps to night only", () => {
    const input = { brandName: "Paracetamol", composition: "paracetamol", frequency: "HS" };
    const day = buildScheduleItem(input);
    expect(day.night.medicines.length).toBe(1);
    expect(day.morning.medicines.length).toBe(0);
    expect(day.afternoon.medicines.length).toBe(0);
    expect(day.evening.medicines.length).toBe(0);
  });

  test("with food timing", () => {
    const input = { brandName: "Paracetamol", composition: "paracetamol", frequency: "HS", withFood: true };
    const day = buildScheduleItem(input);
    expect(day.night.medicines[0].withFood).toBe(true);
  });

  test("unknown frequency does not guess (note added to morning slot)", () => {
    const input = { brandName: "Paracetamol", composition: "paracetamol", frequency: "as needed" };
    const day = buildScheduleItem(input);
    // Unknown frequency puts a note in the morning slot
    expect(day.morning.medicines[0].instructions).toContain("Ask your doctor how often");
  });

  test("buildSchedule maps multiple items", () => {
    const inputs = [
      { brandName: "Paracetamol", composition: "paracetamol", frequency: "BD" },
      { brandName: "Cetirizine", composition: "cetirizine", frequency: "TDS" },
    ];
    const days = buildSchedule(inputs);
    expect(days.length).toBe(2);
  });

  test("flattenSchedule orders slots by time", () => {
    const inputs = [
      { brandName: "Paracetamol", composition: "paracetamol", frequency: "TDS" },
    ];
    const days = buildSchedule(inputs);
    const flattened = flattenSchedule(days);
    const slotKeys = flattened.map((f) => f.slotKey);
    expect(slotKeys).toEqual(["morning", "afternoon", "night"]);
  });

  test("hasUnknownFrequency detects unknown frequency", () => {
    const input = { brandName: "Paracetamol", composition: "paracetamol", frequency: "as needed" };
    const day = buildScheduleItem(input);
    const days = [day];
    expect(hasUnknownFrequency(days)).toBe(true);
  });
});