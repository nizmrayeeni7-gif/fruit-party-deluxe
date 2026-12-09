// Browser-only: saves the day's ranking with its date so it resets correctly on the next day.
import type { Day } from "@/lib/fruit-party";

const KEY = "fruit-party-day";

const isTally = (value: unknown): value is Record<string, number> =>
  typeof value === "object" &&
  value !== null &&
  Object.values(value).every((n) => typeof n === "number");

export function loadDay(): Day | null {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return null;
    const { date, today, total } = raw as Record<string, unknown>;
    if (typeof date !== "string" || !isTally(today) || !isTally(total)) return null;
    return { date, today, total };
  } catch {
    return null;
  }
}

export function saveDay(day: Day): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(day));
  } catch {
    // Storage full or blocked: the game keeps working for this visit.
  }
}
