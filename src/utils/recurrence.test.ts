import { describe, expect, it } from "vitest";
import { moveToStage, nextDueDate, spawnNext } from "./recurrence";
import type { Card } from "../types";

const today = new Date(2026, 5, 10, 15, 0, 0); // 10 Jun 2026

const mk = (over: Partial<Card> = {}): Card => ({
  id: "a",
  title: "Water plants",
  desc: "",
  status: "lenient",
  stage: "inprogress",
  subcards: [{ id: "s1", title: "Fern", done: true }],
  links: [],
  dueDate: "2026-06-10",
  repeat: "weekly",
  ...over,
});

describe("nextDueDate", () => {
  it("steps by the period from the due date", () => {
    expect(nextDueDate("2026-06-10", "daily", today)).toBe("2026-06-11");
    expect(nextDueDate("2026-06-10", "weekly", today)).toBe("2026-06-17");
    expect(nextDueDate("2026-06-10", "monthly", today)).toBe("2026-07-10");
  });

  it("starts from today when there is no due date", () => {
    expect(nextDueDate("", "daily", today)).toBe("2026-06-11");
  });

  it("skips ahead when finishing late so the new card is not overdue", () => {
    expect(nextDueDate("2026-06-01", "daily", today)).toBe("2026-06-11");
    expect(nextDueDate("2026-05-20", "weekly", today)).toBe("2026-06-17");
  });

  it("clamps month ends", () => {
    expect(nextDueDate("2026-01-31", "monthly", new Date(2026, 0, 31))).toBe("2026-02-28");
    expect(nextDueDate("2028-01-31", "monthly", new Date(2028, 0, 31))).toBe("2028-02-29");
  });

  it("rolls over the year", () => {
    expect(nextDueDate("2026-12-31", "daily", new Date(2026, 11, 31))).toBe("2027-01-01");
  });
});

describe("spawnNext", () => {
  it("returns null for non-recurring cards", () => {
    expect(spawnNext(mk({ repeat: undefined }), today)).toBeNull();
  });

  it("copies the card back to todo with unchecked subcards and new ids", () => {
    const next = spawnNext(mk(), today)!;
    expect(next.id).not.toBe("a");
    expect(next.stage).toBe("todo");
    expect(next.dueDate).toBe("2026-06-17");
    expect(next.repeat).toBe("weekly");
    expect(next.subcards[0]).toMatchObject({ title: "Fern", done: false });
    expect(next.subcards[0].id).not.toBe("s1");
  });
});

describe("moveToStage", () => {
  it("spawns the next card when a recurring card is completed", () => {
    const out = moveToStage([mk()], "a", "done", today);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: "a", stage: "done", repeat: undefined });
    expect(out[1]).toMatchObject({ stage: "todo", repeat: "weekly" });
  });

  it("stamps completedAt on completion and clears it when reopened", () => {
    const done = moveToStage([mk({ repeat: undefined })], "a", "done", today);
    expect(done[0].completedAt).toBe(today.toISOString());
    const reopened = moveToStage(done, "a", "todo", today);
    expect(reopened[0].completedAt).toBeUndefined();
  });

  it("keeps the original completedAt when a done card is moved within done", () => {
    const done = mk({ stage: "done", repeat: undefined, completedAt: "2026-06-01T10:00:00.000Z" });
    expect(moveToStage([done], "a", "done", today)[0].completedAt).toBe("2026-06-01T10:00:00.000Z");
  });

  it("does not spawn again when a done card is moved within done", () => {
    const done = mk({ stage: "done", repeat: undefined });
    expect(moveToStage([done], "a", "done", today)).toHaveLength(1);
  });

  it("does not spawn for other moves or non-recurring cards", () => {
    expect(moveToStage([mk()], "a", "todo", today)).toHaveLength(1);
    expect(moveToStage([mk({ repeat: undefined })], "a", "done", today)).toHaveLength(1);
  });

  it("ignores unknown ids", () => {
    const cards = [mk()];
    expect(moveToStage(cards, "zzz", "done", today)).toBe(cards);
  });
});
