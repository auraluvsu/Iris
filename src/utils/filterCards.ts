import type { Card, CardStage, CardStatus } from "../types";
import { getDueState, type DueState } from "./dueDate";

export interface CardFilters {
  query: string;
  statuses: CardStatus[];
  stages: CardStage[];
  due: DueState["state"][];
  tags: string[];
}

export const EMPTY_FILTERS: CardFilters = {
  query: "",
  statuses: [],
  stages: [],
  due: [],
  tags: [],
};

export function hasActiveFilters(f: CardFilters): boolean {
  return (
    f.query.trim() !== "" ||
    f.statuses.length > 0 ||
    f.stages.length > 0 ||
    f.due.length > 0 ||
    f.tags.length > 0
  );
}

function matchesQuery(card: Card, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    card.title,
    card.desc,
    ...(card.tags ?? []),
    ...(card.subcards ?? []).map((s) => s.title),
  ];
  return haystack.some((text) => text.toLowerCase().includes(q));
}

/**
 * Keeps cards that match every active filter group.
 * Within a group (e.g. two statuses) a card matches if it fits any one of them.
 * For tags, a card must have every selected tag.
 */
export function filterCards(cards: Card[], f: CardFilters): Card[] {
  if (!hasActiveFilters(f)) return cards;
  return cards.filter((c) => {
    if (!matchesQuery(c, f.query)) return false;
    if (f.statuses.length && !f.statuses.includes(c.status)) return false;
    if (f.stages.length && !f.stages.includes(c.stage)) return false;
    if (f.due.length && !f.due.includes(getDueState(c.dueDate).state)) return false;
    if (f.tags.length && !f.tags.every((t) => (c.tags ?? []).includes(t))) return false;
    return true;
  });
}
