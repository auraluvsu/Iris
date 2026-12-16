import type { Card, CardStage, Recurrence } from "../types";

export const RECURRENCES: Recurrence[] = ["daily", "weekly", "monthly"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parse(date: string): Date {
  return new Date(date + "T00:00:00");
}

/** Adds one period to a date, clamping the day so Jan 31 + 1 month is Feb 28/29. */
function step(d: Date, repeat: Recurrence): Date {
  const next = new Date(d);
  if (repeat === "daily") next.setDate(next.getDate() + 1);
  else if (repeat === "weekly") next.setDate(next.getDate() + 7);
  else {
    const day = d.getDate();
    next.setDate(1);
    next.setMonth(next.getMonth() + 1);
    const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(day, lastDay));
  }
  return next;
}

/**
 * The next due date after completing a recurring card.
 * Starts from the current due date (or today when there is none) and steps forward
 * until the result is after today, so finishing late does not create a past-due card.
 */
export function nextDueDate(dueDate: string, repeat: Recurrence, today = new Date()): string {
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let d = dueDate ? parse(dueDate) : todayStart;
  do {
    d = step(d, repeat);
  } while (d.getTime() <= todayStart.getTime());
  return toDateString(d);
}

/** A fresh copy of a recurring card for its next occurrence. */
export function spawnNext(card: Card, today = new Date()): Card | null {
  if (!card.repeat) return null;
  return {
    ...card,
    id: crypto.randomUUID(),
    stage: "todo",
    dueDate: nextDueDate(card.dueDate, card.repeat, today),
    subcards: card.subcards.map((s) => ({ ...s, id: crypto.randomUUID(), done: false })),
    archivedAt: undefined,
    completedAt: undefined,
  };
}

/**
 * Moves a card to a stage. When a recurring card first reaches "done", the finished
 * card stops repeating and a new copy for the next occurrence is added to the end.
 */
export function moveToStage(
  cards: Card[],
  id: string,
  stage: CardStage,
  today = new Date(),
): Card[] {
  const card = cards.find((c) => c.id === id);
  if (!card) return cards;
  const completing = stage === "done" && card.stage !== "done";
  const next = completing ? spawnNext(card, today) : null;
  const completedAt =
    stage !== "done" ? undefined : completing ? today.toISOString() : card.completedAt;
  const moved = cards.map((c) =>
    c.id === id ? { ...c, stage, completedAt, ...(next ? { repeat: undefined } : {}) } : c,
  );
  return next ? [...moved, next] : moved;
}
