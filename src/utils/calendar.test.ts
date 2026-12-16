import { describe, expect, it } from "vitest";
import { groupByDue, monthGrid, monthLabel, shiftMonth } from "./calendar";

describe("monthGrid", () => {
  it("starts weeks on Monday and covers the whole month", () => {
    const weeks = monthGrid(2026, 5); // June 2026, 1 June is a Monday
    expect(weeks[0][0]).toBe("2026-06-01");
    expect(weeks).toHaveLength(5);
    expect(weeks[4][6]).toBe("2026-07-05");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("pads with days from the previous month", () => {
    const weeks = monthGrid(2026, 6); // July 2026, 1 July is a Wednesday
    expect(weeks[0].slice(0, 3)).toEqual(["2026-06-29", "2026-06-30", "2026-07-01"]);
  });

  it("uses six weeks when the month needs them", () => {
    expect(monthGrid(2026, 7)).toHaveLength(6); // Aug 2026 starts on Saturday
  });

  it("handles February in a leap year", () => {
    const days = monthGrid(2028, 1).flat();
    expect(days).toContain("2028-02-29");
  });
});

describe("shiftMonth", () => {
  it("wraps across years in both directions", () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe("monthLabel / groupByDue", () => {
  it("formats the month", () => {
    expect(monthLabel(2026, 5)).toBe("June 2026");
  });

  it("groups by due date and skips empty ones", () => {
    const grouped = groupByDue([
      { dueDate: "2026-06-10", n: 1 },
      { dueDate: "", n: 2 },
      { dueDate: "2026-06-10", n: 3 },
    ]);
    expect(Object.keys(grouped)).toEqual(["2026-06-10"]);
    expect(grouped["2026-06-10"]).toHaveLength(2);
  });
});
