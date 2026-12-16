import type { Card, ListItem } from "../types";

/** Builds a new to-do card from a list item. The list name is kept in the description. */
export function itemToCard(item: ListItem, listName: string): Card {
  return {
    id: crypto.randomUUID(),
    title: item.text.trim(),
    desc: `From list: ${listName}`,
    status: "lenient",
    stage: "todo",
    subcards: [],
    links: [],
    dueDate: "",
  };
}
