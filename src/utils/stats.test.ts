import { describe, expect, it } from "vitest";
import { completionsByDay, sessionsByCard, undatedDoneCount } from "./stats";
import type { Card } from "../types";

const mk = (over: Partial<Card>): Card => ({
  id: "x",
  title: "T",
  desc: "",
  status: "lenient",
  stage: "done",
  subcards: [],
  links: [],
  dueDate: "",
  ...over,
});

const today = new Date(2026, 5, 10, 18, 0, 0);

describe("completionsByDay", () => {
  it("returns seven days ending today with zeros filled in", () => {
    const out = completionsByDay([], 7, today);
    expect(out).toHaveLength(7);
    expect(out[0].date).toBe("2026-06-04");
    expect(out[6].date).toBe("2026-06-10");
    expect(out.every((d) => d.count === 0)).toBe(true);
  });

  it("counts completions per local day", () => {
    const cards = [
      mk({ id: "a", completedAt: new Date(2026, 5, 10, 9, 0).toISOString() }),
      mk({ id: "b", completedAt: new Date(2026, 5, 10, 17, 0).toISOString() }),
      mk({ id: "c", completedAt: new Date(2026, 5, 8, 12, 0).toISOString() }),
    ];
    const out = completionsByDay(cards, 7, today);
    expect(out.find((d) => d.date === "2026-06-10")?.count).toBe(2);
    expect(out.find((d) => d.date === "2026-06-08")?.count).toBe(1);
  });

  it("ignores cards that are not done, lack a timestamp, or fall outside the window", () => {
    const cards = [
      mk({ stage: "todo", completedAt: new Date(2026, 5, 10).toISOString() }),
      mk({ completedAt: undefined }),
      mk({ completedAt: new Date(2026, 4, 1).toISOString() }),
    ];
    expect(completionsByDay(cards, 7, today).reduce((n, d) => n + d.count, 0)).toBe(0);
  });
});

describe("sessionsByCard", () => {
  const cards = [
    mk({ id: "a", title: "Alpha" }),
    mk({ id: "b", title: "Beta" }),
    mk({ id: "c", title: "Gamma" }),
  ];

  it("sorts by sessions then title and drops zeros and unknown ids", () => {
    const out = sessionsByCard(cards, { a: 2, b: 5, ghost: 9 });
    expect(out.map((c) => c.id)).toEqual(["b", "a"]);
  });

  it("respects the limit", () => {
    expect(sessionsByCard(cards, { a: 1, b: 1, c: 1 }, 2)).toHaveLength(2);
  });
});

describe("undatedDoneCount", () => {
  it("counts only done cards that have no completedAt", () => {
    const cards = [
      mk({ id: "a" }),
      mk({ id: "b", completedAt: "2026-06-10T10:00:00" }),
      mk({ id: "c", stage: "todo" }),
    ];
    expect(undatedDoneCount(cards)).toBe(1);
  });
});
