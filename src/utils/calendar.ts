import { toDateString } from "./recurrence";

/**
 * Weeks (Monday first) covering the given month. Each day is a "YYYY-MM-DD" string.
 * Includes the trailing and leading days of neighbouring months to fill whole weeks.
 * @param month 0-11
 */
export function monthGrid(year: number, month: number): string[][] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weekCount = Math.ceil((offset + daysInMonth) / 7);

  const weeks: string[][] = [];
  for (let w = 0; w < weekCount; w++) {
    const week: string[] = [];
    for (let d = 0; d < 7; d++) {
      week.push(toDateString(new Date(year, month, 1 - offset + w * 7 + d)));
    }
    weeks.push(week);
  }
  return weeks;
}

/** Returns the year/month after shifting by `delta` months. */
export function shiftMonth(
  year: number,
  month: number,
  delta: number,
): { year: number; month: number } {
  const d = new Date(year, month + delta, 1);
  return { year: d.getFullYear(), month: d.getMonth() };
}

export function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

/** Groups items with a non-empty dueDate by that date. */
export function groupByDue<T extends { dueDate: string }>(items: T[]): Record<string, T[]> {
  const out: Record<string, T[]> = {};
  for (const item of items) {
    if (!item.dueDate) continue;
    (out[item.dueDate] ??= []).push(item);
  }
  return out;
}
