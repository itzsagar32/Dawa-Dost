/**
 * lib/schedule.ts — builds a simple daily schedule an elderly person can follow.
 * Pure function, no AI. Times are suggestions only; never tell the user to
 * start, stop or change a dose.
 *
 * Frequency strings supported:
 *   - "1-0-1", "1-0-0", "0-1-0", "0-0-1" (Indian shorthand: morning-afternoon-night)
 *   - "OD", "once daily"
 *   - "BD", "twice daily"
 *   - "TDS", "thrice daily"
 *   - "HS", "at night / bedtime"
 *   - "SOS", "as needed"
 *   - "after food", "before food", "with food"
 *
 * Unknown frequencies return "Ask your doctor how often" instead of guessing.
 */

export interface ScheduleInput {
  brandName: string;
  composition: string;
  frequency?: string; // e.g. "twice daily", "BD", "1-0-1", "HS"
  withFood?: boolean; // from explain output takeWithFood
}

export interface ScheduleSlot {
  label: string; // "Morning", "Afternoon", "Evening", "Night"
  icon: "sun" | "moon";
  time: string; // suggested clock time
  medicines: ScheduleMedicine[];
}

export interface ScheduleMedicine {
  brandName: string;
  composition: string;
  withFood: boolean;
  instructions: string;
}

export interface ScheduleDay {
  morning: ScheduleSlot;
  afternoon: ScheduleSlot;
  evening: ScheduleSlot;
  night: ScheduleSlot;
}

const INDIAN_FREQUENCY_MAP: Record<string, string[]> = {
  // "1-0-1" = morning + night
  "1-0-1": ["morning", "night"],
  "1-0-0": ["morning"],
  "0-1-0": ["afternoon"],
  "0-0-1": ["night"],
  "1-1-1": ["morning", "afternoon", "night"],
  // Standard abbreviations
  od: ["morning"],
  "once daily": ["morning"],
  bd: ["morning", "night"],
  "twice daily": ["morning", "night"],
  tds: ["morning", "afternoon", "night"],
  "thrice daily": ["morning", "afternoon", "night"],
  hs: ["night"],
  "at night": ["night"],
  bedtime: ["night"],
  sos: [], // as needed — no fixed schedule
  "as needed": [],
};

const SLOT_TIMES: Record<string, string> = {
  morning: "8:00 AM",
  afternoon: "2:00 PM",
  evening: "6:00 PM",
  night: "10:00 PM",
};

const SLOT_LABELS: Record<string, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};

const SLOT_ICONS: Record<string, "sun" | "moon"> = {
  morning: "sun",
  afternoon: "sun",
  evening: "sun",
  night: "moon",
};

function normalizeFreq(freq?: string): string {
  return (freq ?? "").toLowerCase().trim();
}

/**
 * Returns the slots a frequency maps to, or null if unknown.
 */
function frequencyToSlots(freq: string): string[] | null {
  const key = normalizeFreq(freq);
  if (!key) return null;
  return INDIAN_FREQUENCY_MAP[key] ?? null;
}

function foodTiming(withFood?: boolean): string {
  if (withFood === true) return "Take after food.";
  if (withFood === false) return "Take as directed by your doctor.";
  return "Take as directed by your doctor.";
}

export function buildScheduleItem(input: ScheduleInput): ScheduleDay {
  const emptySlot = (labelKey: string): ScheduleSlot => ({
    label: SLOT_LABELS[labelKey],
    icon: SLOT_ICONS[labelKey],
    time: SLOT_TIMES[labelKey],
    medicines: [],
  });

  const day: ScheduleDay = {
    morning: emptySlot("morning"),
    afternoon: emptySlot("afternoon"),
    evening: emptySlot("evening"),
    night: emptySlot("night"),
  };

  const freq = normalizeFreq(input.frequency);
  const slots = frequencyToSlots(freq);

  const withFood = input.withFood ?? false;
  const foodNote = foodTiming(withFood);

  const med: ScheduleMedicine = {
    brandName: input.brandName,
    composition: input.composition,
    withFood,
    instructions: `${foodNote} Do not start, stop or change the dose without asking your doctor or pharmacist.`,
  };

  if (!slots) {
    // Unknown frequency — put a note in all slots? No: show "Ask your doctor"
    // We mark the day as unknown by leaving slots empty and adding a note.
    day.morning.medicines.push({
      ...med,
      brandName: input.brandName + " (?)",
      instructions: "Ask your doctor how often to take this medicine.",
    });
    return day;
  }

  for (const slotKey of slots) {
    day[slotKey as keyof ScheduleDay].medicines.push(med);
  }

  return day;
}

export function buildSchedule(items: ScheduleInput[]): ScheduleDay[] {
  return items.map(buildScheduleItem);
}

export function flattenSchedule(days: ScheduleDay[]): Array<{
  slotKey: "morning" | "afternoon" | "evening" | "night";
  slot: ScheduleSlot;
}> {
  const result: Array<{
    slotKey: "morning" | "afternoon" | "evening" | "night";
    slot: ScheduleSlot;
  }> = [];
  const order: Array<"morning" | "afternoon" | "evening" | "night"> = [
    "morning",
    "afternoon",
    "evening",
    "night",
  ];
  for (const slotKey of order) {
    for (const day of days) {
      const slot = day[slotKey];
      if (slot.medicines.length > 0) {
        result.push({ slotKey, slot });
      }
    }
  }
  return result;
}

export function hasUnknownFrequency(days: ScheduleDay[]): boolean {
  return days.some((d) =>
    Object.values(d).some(
      (s) =>
        s.medicines.length === 1 &&
        s.medicines[0].instructions.includes("Ask your doctor how often")
    )
  );
}
