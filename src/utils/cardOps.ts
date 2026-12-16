import type { Card } from "../types";
import { moveToStage } from "./recurrence";

/**
 * Adds a new card or replaces an existing one. If the edit moves a recurring card to
 * "done", the next occurrence is created too.
 */
export function upsertCard(cards: Card[], card: Card): Card[] {
  if (!cards.some((c) => c.id === card.id)) return [...cards, card];
  // Keep the old stage while replacing the card, then move it so recurrence runs.
  const replaced = cards.map((c) => (c.id === card.id ? { ...card, stage: c.stage } : c));
  return moveToStage(replaced, card.id, card.stage);
}
