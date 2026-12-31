import type { Card, TaskList } from "../types";
import { sanitizeCard, sanitizeList } from "./importData";
import {
  loadSessions,
  normalizeSettings,
  saveSessions,
  type PomodoroSettings,
  type Sessions,
} from "./pomodoroSettings";
import { announceReplaced, isArray, isCardArray, load, save } from "./storage";
import type { Snapshot } from "./syncMerge";

// Turns the synced localStorage keys into records and back. Theme, backdrop and the daily
// focus selection stay on each device.

export const SYNCED_KEYS = ["cards", "archived", "lists", "pomodoroSessions", "pomodoroSettings"];

export interface SyncRow {
  kind: string;
  id: string;
  data: unknown;
}

interface AppData {
  cards: Card[];
  archived: Card[];
  lists: TaskList[];
  sessions: Sessions;
  settings: PomodoroSettings | null;
}

const ORDERS = ["cards", "archived", "lists"] as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const present = <T>(v: T | null): v is T => v !== null;

function toSnapshot(data: AppData): Snapshot {
  const out: Snapshot = new Map();
  for (const card of data.cards) out.set(`card/${card.id}`, { archived: false, card });
  for (const card of data.archived) out.set(`card/${card.id}`, { archived: true, card });
  for (const list of data.lists) out.set(`list/${list.id}`, list);
  for (const [id, count] of Object.entries(data.sessions)) out.set(`session/${id}`, count);
  if (data.settings) out.set("setting/pomodoro", data.settings);
  // Order is its own record, so moving one card does not rewrite all the others.
  for (const key of ORDERS) {
    out.set(
      `setting/order-${key}`,
      data[key].map((x) => x.id),
    );
  }
  return out;
}

function inOrder<T extends { id: string }>(items: T[], order: unknown): T[] {
  const rank = new Map((Array.isArray(order) ? order : []).map((id: unknown, i) => [id, i]));
  const at = (x: T): number => rank.get(x.id) ?? Number.MAX_SAFE_INTEGER;
  return [...items].sort((a, b) => at(a) - at(b) || (a.id < b.id ? -1 : 1));
}

function fromSnapshot(snapshot: Snapshot): AppData {
  const data: AppData = { cards: [], archived: [], lists: [], sessions: {}, settings: null };
  for (const [key, value] of snapshot) {
    const id = key.slice(key.indexOf("/") + 1);
    if (key.startsWith("card/")) {
      const { archived, card } = value as { archived: boolean; card: Card };
      (archived ? data.archived : data.cards).push(card);
    } else if (key.startsWith("list/")) data.lists.push(value as TaskList);
    else if (key.startsWith("session/")) data.sessions[id] = value as number;
    else if (key === "setting/pomodoro") data.settings = value as PomodoroSettings;
  }
  data.cards = inOrder(data.cards, snapshot.get("setting/order-cards"));
  data.archived = inOrder(data.archived, snapshot.get("setting/order-archived"));
  data.lists = inOrder(data.lists, snapshot.get("setting/order-lists"));
  return data;
}

/** Rebuilds the order records so they name exactly the items that exist. */
export const tidy = (snapshot: Snapshot): Snapshot => toSnapshot(fromSnapshot(snapshot));

/** Cleans one server row. Null means this version does not know it, and it is left alone. */
function parseRow({ kind, id, data }: SyncRow): unknown {
  if (kind === "card" && isObj(data)) {
    const card = sanitizeCard(data.card);
    return card?.id === id ? { archived: data.archived === true, card } : null;
  }
  if (kind === "list") {
    const list = sanitizeList(data);
    return list?.id === id ? list : null;
  }
  if (kind === "session") return typeof data === "number" && data > 0 ? Math.floor(data) : null;
  if (kind === "setting" && id === "pomodoro") return isObj(data) ? normalizeSettings(data) : null;
  if (kind === "setting" && ORDERS.some((k) => id === `order-${k}`)) {
    return Array.isArray(data) ? data : null;
  }
  return null;
}

export function parseRows(rows: SyncRow[]): Snapshot {
  const out: Snapshot = new Map();
  for (const row of rows) {
    const value = parseRow(row);
    if (value !== null) out.set(`${row.kind}/${row.id}`, value);
  }
  return out;
}

export interface LocalData {
  snapshot: Snapshot;
  /** False when a key is missing or unreadable. Absent items then do not mean "deleted". */
  intact: boolean;
}

export function readLocal(): LocalData {
  const cards = load<Card[] | null>("cards", null, isCardArray);
  const archived = load<Card[] | null>("archived", null, isCardArray);
  const lists = load<unknown[] | null>("lists", null, isArray);
  const settings = load<unknown>("pomodoroSettings", null);
  return {
    intact: cards !== null && archived !== null && lists !== null,
    snapshot: toSnapshot({
      cards: (cards ?? []).map(sanitizeCard).filter(present),
      archived: (archived ?? []).map(sanitizeCard).filter(present),
      lists: (lists ?? []).map(sanitizeList).filter(present),
      sessions: loadSessions(),
      settings: settings === null ? null : normalizeSettings(settings),
    }),
  };
}

/** Writes a snapshot to localStorage and tells open pages to read it again. */
export function writeLocal(snapshot: Snapshot): void {
  const before = SYNCED_KEYS.map((key) => localStorage.getItem(key));
  const data = fromSnapshot(snapshot);
  save("cards", data.cards);
  save("archived", data.archived);
  save("lists", data.lists);
  saveSessions(data.sessions);
  save("pomodoroSettings", data.settings);
  if (SYNCED_KEYS.some((key, i) => localStorage.getItem(key) !== before[i])) announceReplaced();
}
