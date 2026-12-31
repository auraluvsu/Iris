import { describe, expect, it } from "vitest";
import { canonical, diff, fingerprint, merge, toBase, type Snapshot } from "./syncMerge";

const snap = (o: Record<string, unknown>): Snapshot => new Map(Object.entries(o));
const run = (base: object, local: object, remote: object): object =>
  Object.fromEntries(merge(toBase(snap({ ...base })), snap({ ...local }), snap({ ...remote })));

describe("merge", () => {
  it("takes the side that changed", () => {
    expect(run({ a: 1 }, { a: 2 }, { a: 1 })).toEqual({ a: 2 });
    expect(run({ a: 1 }, { a: 1 }, { a: 2 })).toEqual({ a: 2 });
  });

  it("keeps additions from both sides", () => {
    expect(run({}, { a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 });
  });

  it("passes on deletions from either side", () => {
    expect(run({ a: 1 }, {}, { a: 1 })).toEqual({});
    expect(run({ a: 1 }, { a: 1 }, {})).toEqual({});
  });

  it("keeps an edit over a deletion", () => {
    expect(run({ a: 1 }, { a: 2 }, {})).toEqual({ a: 2 });
    expect(run({ a: 1 }, {}, { a: 2 })).toEqual({ a: 2 });
  });

  it("prefers this device when both edited, and the server on first contact", () => {
    expect(run({ a: 1 }, { a: 2 }, { a: 3 })).toEqual({ a: 2 });
    expect(run({}, { a: 2 }, { a: 3 })).toEqual({ a: 3 });
  });

  it("deletes nothing without a base", () => {
    expect(run({}, {}, { a: 1 })).toEqual({ a: 1 });
    expect(run({}, { a: 1 }, {})).toEqual({ a: 1 });
  });
});

describe("comparison", () => {
  it("ignores key order and undefined, but not array order", () => {
    expect(canonical({ b: 1, a: { d: 1, c: 2 } })).toBe(canonical({ a: { c: 2, d: 1 }, b: 1 }));
    expect(fingerprint({ a: 1, b: undefined })).toBe(fingerprint({ a: 1 }));
    expect(fingerprint([1, 2])).not.toBe(fingerprint([2, 1]));
  });

  it("lists only what differs", () => {
    expect(diff(snap({ a: 1, b: 1, c: 1 }), snap({ a: 1, b: 2, d: 1 }))).toEqual({
      upserts: ["b", "d"],
      deletes: ["c"],
    });
  });
});
