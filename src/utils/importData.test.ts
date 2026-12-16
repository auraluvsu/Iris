import { describe, expect, it } from "vitest";
import { applyImport, parseImport } from "./importData";
import { load, save } from "./storage";
import type { Card } from "../types";

const card = (id: string, title = id): Card => ({
  id,
  title,
  desc: "",
  status: "lenient",
  stage: "todo",
  subcards: [],
  links: [],
  dueDate: "",
});

const file = (over: Record<string, unknown> = {}): string =>
  JSON.stringify({ version: 1, cards: [card("a")], archived: [], lists: [], ...over });

describe("parseImport", () => {
  it("rejects invalid JSON", () => {
    expect(parseImport("{nope")).toMatchObject({ ok: false });
  });

  it("rejects files that are not an export", () => {
    expect(parseImport('{"hello":1}')).toMatchObject({ ok: false });
    expect(parseImport("[1,2]")).toMatchObject({ ok: false });
  });

  it("rejects a newer export version", () => {
    expect(parseImport(file({ version: 2 }))).toMatchObject({ ok: false });
  });

  it("fills missing card fields and drops entries without an id", () => {
    const r = parseImport(
      JSON.stringify({ cards: [{ id: "x", title: "X", status: "bogus" }, { title: "no id" }] }),
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.bundle.cards).toHaveLength(1);
      expect(r.bundle.cards[0]).toMatchObject({
        id: "x",
        status: "lenient",
        stage: "todo",
        subcards: [],
      });
    }
  });

  it("keeps and normalizes tags", () => {
    const r = parseImport(
      JSON.stringify({ cards: [{ id: "x", title: "X", tags: ["#Work", 3, " "] }] }),
    );
    expect(r.ok && r.bundle.cards[0].tags).toEqual(["work"]);
  });

  it("clamps imported pomodoro settings", () => {
    const r = parseImport(file({ pomodoroSettings: { workMins: 9999 } }));
    expect(r.ok && r.bundle.pomodoroSettings?.workMins).toBe(180);
  });
});

describe("applyImport", () => {
  const bundleOf = (text: string) => {
    const r = parseImport(text);
    if (!r.ok) throw new Error(r.error);
    return r.bundle;
  };

  it("replace overwrites existing data", () => {
    save("cards", [card("old")]);
    applyImport(bundleOf(file()), "replace");
    expect(load<Card[]>("cards", []).map((c) => c.id)).toEqual(["a"]);
  });

  it("merge keeps existing cards and adds new ids only", () => {
    save("cards", [card("a", "mine")]);
    applyImport(bundleOf(file({ cards: [card("a", "theirs"), card("b")] })), "merge");
    const cards = load<Card[]>("cards", []);
    expect(cards.map((c) => c.id)).toEqual(["a", "b"]);
    expect(cards[0].title).toBe("mine");
  });

  it("merge does not resurrect a card that is archived locally", () => {
    save("archived", [card("a")]);
    applyImport(bundleOf(file()), "merge");
    expect(load<Card[]>("cards", [])).toHaveLength(0);
  });

  it("merge keeps the higher pomodoro session count", () => {
    save("pomodoroSessions", { a: 5 });
    applyImport(bundleOf(file({ pomodoroSessions: { a: 2, b: 1 } })), "merge");
    expect(load("pomodoroSessions", {})).toEqual({ a: 5, b: 1 });
  });
});
