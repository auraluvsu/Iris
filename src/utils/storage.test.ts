import { describe, expect, it, vi } from "vitest";
import {
  SCHEMA_VERSION,
  ensureSchemaVersion,
  getSchemaVersion,
  isCardArray,
  load,
  runMigrations,
  save,
} from "./storage";

describe("storage", () => {
  it("returns the fallback for a missing key", () => {
    expect(load("nope", [1])).toEqual([1]);
  });

  it("returns the fallback for invalid JSON", () => {
    localStorage.setItem("bad", "{oops");
    expect(load("bad", "x")).toBe("x");
  });

  it("round-trips values", () => {
    save("k", { a: 1 });
    expect(load("k", null)).toEqual({ a: 1 });
  });

  it("returns the fallback when validation fails", () => {
    save("cards", [{ nope: true }]);
    expect(load("cards", [], isCardArray)).toEqual([]);
  });

  it("accepts valid cards", () => {
    save("cards", [{ id: "a", title: "A" }]);
    expect(load("cards", [], isCardArray)).toHaveLength(1);
  });

  it("stamps the schema version once", () => {
    expect(getSchemaVersion()).toBe(0);
    ensureSchemaVersion();
    expect(getSchemaVersion()).toBe(SCHEMA_VERSION);
  });

  describe("runMigrations", () => {
    it("runs each step in order, from the stored version up to the target", () => {
      save("schemaVersion", 1);
      const order: number[] = [];
      runMigrations({ 1: () => order.push(1), 2: () => order.push(2), 3: () => order.push(3) }, 3);
      expect(order).toEqual([1, 2]);
      expect(getSchemaVersion()).toBe(3);
    });

    it("treats unstamped data as version 0 and runs every step", () => {
      const order: number[] = [];
      runMigrations({ 0: () => order.push(0), 1: () => order.push(1) }, 2);
      expect(order).toEqual([0, 1]);
      expect(getSchemaVersion()).toBe(2);
    });

    it("lets a migration rewrite stored data", () => {
      save("schemaVersion", 1);
      save("cards", [{ id: "a", title: "Old" }]);
      runMigrations(
        {
          1: () =>
            save(
              "cards",
              load<{ id: string; title: string }[]>("cards", []).map((c) => ({ ...c, tags: [] })),
            ),
        },
        2,
      );
      expect(load("cards", [])).toEqual([{ id: "a", title: "Old", tags: [] }]);
    });

    it("stops at a failing step, keeps the earlier stamp, and does not throw", () => {
      save("schemaVersion", 1);
      const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const later = vi.fn();
      expect(() =>
        runMigrations(
          {
            1: () => undefined,
            2: () => {
              throw new Error("boom");
            },
            3: later,
          },
          4,
        ),
      ).not.toThrow();
      expect(getSchemaVersion()).toBe(2);
      expect(later).not.toHaveBeenCalled();
      error.mockRestore();
    });

    it("leaves data from a newer app alone and does not downgrade the stamp", () => {
      save("schemaVersion", 9);
      const step = vi.fn();
      runMigrations({ 1: step }, 2);
      expect(step).not.toHaveBeenCalled();
      expect(getSchemaVersion()).toBe(9);
    });
  });
});
