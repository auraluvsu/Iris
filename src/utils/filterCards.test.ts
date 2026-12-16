import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_FILTERS, filterCards, hasActiveFilters } from "./filterCards";
import type { Card } from "../types";

const mk = (over: Partial<Card>): Card => ({
  id: over.id ?? "x",
  title: "T",
  desc: "",
  status: "lenient",
  stage: "todo",
  subcards: [],
  links: [],
  dueDate: "",
  ...over,
});

describe("filterCards", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 10, 12, 0, 0));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const cards = [
    mk({ id: "a", title: "Write report", status: "urgent", dueDate: "2026-06-09", tags: ["work"] }),
    mk({ id: "b", title: "Buy milk", desc: "oat", stage: "inprogress", dueDate: "2026-06-12" }),
    mk({
      id: "c",
      title: "Plan trip",
      tags: ["home", "fun"],
      subcards: [{ id: "s", title: "Book flights", done: false }],
    }),
  ];
  const ids = (list: Card[]): string[] => list.map((c) => c.id);

  it("returns the same array when nothing is active", () => {
    expect(filterCards(cards, EMPTY_FILTERS)).toBe(cards);
    expect(hasActiveFilters(EMPTY_FILTERS)).toBe(false);
  });

  it("searches title, description, tags, and subcards case-insensitively", () => {
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, query: "REPORT" }))).toEqual(["a"]);
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, query: "oat" }))).toEqual(["b"]);
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, query: "fun" }))).toEqual(["c"]);
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, query: "flights" }))).toEqual(["c"]);
  });

  it("filters by status and stage", () => {
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, statuses: ["urgent"] }))).toEqual(["a"]);
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, stages: ["inprogress"] }))).toEqual(["b"]);
  });

  it("filters by due state", () => {
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, due: ["overdue"] }))).toEqual(["a"]);
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, due: ["soon"] }))).toEqual(["b"]);
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, due: ["none"] }))).toEqual(["c"]);
  });

  it("requires every selected tag", () => {
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, tags: ["home", "fun"] }))).toEqual(["c"]);
    expect(ids(filterCards(cards, { ...EMPTY_FILTERS, tags: ["home", "work"] }))).toEqual([]);
  });

  it("combines groups with AND", () => {
    expect(
      ids(filterCards(cards, { ...EMPTY_FILTERS, query: "rep", statuses: ["urgent"] })),
    ).toEqual(["a"]);
    expect(
      ids(filterCards(cards, { ...EMPTY_FILTERS, query: "milk", statuses: ["urgent"] })),
    ).toEqual([]);
  });
});
