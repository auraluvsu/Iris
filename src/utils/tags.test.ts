import { describe, expect, it } from "vitest";
import { addTag, collectTags, normalizeTag, tagColor } from "./tags";

describe("tags", () => {
  it("normalizes case, hashes, and whitespace", () => {
    expect(normalizeTag("  #Work  Stuff ")).toBe("work stuff");
    expect(normalizeTag("###")).toBe("");
  });

  it("caps tag length", () => {
    expect(normalizeTag("a".repeat(50))).toHaveLength(24);
  });

  it("adds without duplicates", () => {
    expect(addTag(["a"], "B")).toEqual(["a", "b"]);
    expect(addTag(["a"], " #A ")).toEqual(["a"]);
    expect(addTag(["a"], "   ")).toEqual(["a"]);
  });

  it("collects sorted unique tags and tolerates cards without tags", () => {
    expect(collectTags([{ tags: ["b", "a"] }, {}, { tags: ["a"] }])).toEqual(["a", "b"]);
  });

  it("gives a stable color per tag", () => {
    expect(tagColor("x")).toBe(tagColor("x"));
    expect(tagColor("x")).toMatch(/^hsl\(/);
  });
});
