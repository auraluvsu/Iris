import { describe, expect, it } from "vitest";
import { upsertCard } from "./cardOps";
import type { Card } from "../types";

const mk = (over: Partial<Card> = {}): Card => ({
  id: "a",
  title: "A",
  desc: "",
  status: "lenient",
  stage: "todo",
  subcards: [],
  links: [],
  dueDate: "",
  ...over,
});

describe("upsertCard", () => {
  it("appends a new card", () => {
    expect(upsertCard([mk()], mk({ id: "b" })).map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("replaces an existing card in place", () => {
    const out = upsertCard([mk(), mk({ id: "b" })], mk({ title: "Edited" }));
    expect(out.map((c) => c.title)).toEqual(["Edited", "A"]);
  });

  it("spawns the next occurrence when a recurring card is edited into done", () => {
    const out = upsertCard([mk({ repeat: "daily" })], mk({ repeat: "daily", stage: "done" }));
    expect(out).toHaveLength(2);
    expect(out[0].stage).toBe("done");
    expect(out[1].stage).toBe("todo");
  });
});
