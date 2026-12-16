import { describe, expect, it } from "vitest";
import { itemToCard } from "./listToCard";

describe("itemToCard", () => {
  it("creates a todo card titled after the item and noting the list", () => {
    const card = itemToCard({ id: "i1", text: "  Buy milk ", done: false }, "Groceries");
    expect(card).toMatchObject({
      title: "Buy milk",
      desc: "From list: Groceries",
      stage: "todo",
      status: "lenient",
      subcards: [],
      links: [],
    });
    expect(card.id).toBeTruthy();
  });

  it("gives each card a unique id", () => {
    const item = { id: "i1", text: "x", done: false };
    expect(itemToCard(item, "L").id).not.toBe(itemToCard(item, "L").id);
  });
});
