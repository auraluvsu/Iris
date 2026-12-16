import type { Card } from "../types";
import type { Sessions } from "./pomodoroSettings";
import { toDateString } from "./recurrence";

export interface DayCount {
  date: string;
  count: number;
}

/**
 * Cards completed on each of the last `days` days, oldest first, ending today.
 * Uses `completedAt`, so cards finished before it existed are not counted.
 */
export function completionsByDay(cards: Card[], days = 7, today = new Date()): DayCount[] {
  const counts = new Map<string, number>();
  for (const c of cards) {
    if (c.stage !== "done" || !c.completedAt) continue;
    const key = toDateString(new Date(c.completedAt));
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const out: DayCount[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const date = toDateString(d);
    out.push({ date, count: counts.get(date) ?? 0 });
  }
  return out;
}

/** Done cards with no `completedAt` (finished before it was recorded); they cannot appear in the weekly chart. */
export function undatedDoneCount(cards: Card[]): number {
  return cards.filter((c) => c.stage === "done" && !c.completedAt).length;
}

export interface CardSessions {
  id: string;
  title: string;
  sessions: number;
}

/** Cards with Pomodoro sessions, most sessions first. Sessions for deleted cards are ignored. */
export function sessionsByCard(cards: Card[], sessions: Sessions, limit = 5): CardSessions[] {
  return cards
    .map((c) => ({ id: c.id, title: c.title, sessions: sessions[c.id] ?? 0 }))
    .filter((c) => c.sessions > 0)
    .sort((a, b) => b.sessions - a.sessions || a.title.localeCompare(b.title))
    .slice(0, limit);
}
