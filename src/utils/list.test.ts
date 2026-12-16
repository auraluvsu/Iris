import { describe, expect, it } from "vitest";
import { insertAt } from "./list";

describe("insertAt", () => {
  it("inserts in the middle without mutating the input", () => {
    const input = [1, 2, 4];
    expect(insertAt(input, 3, 2)).toEqual([1, 2, 3, 4]);
    expect(input).toEqual([1, 2, 4]);
  });

  it("clamps out-of-range indexes", () => {
    expect(insertAt([1], 0, -5)).toEqual([0, 1]);
    expect(insertAt([1], 2, 99)).toEqual([1, 2]);
  });
});
