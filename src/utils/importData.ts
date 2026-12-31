import type { Card, CardStage, CardStatus, ListType, Recurrence, TaskList } from "../types";
import { load, save, isCardArray, isArray, SCHEMA_VERSION } from "./storage";
import { normalizeTag } from "./tags";
import { normalizeSettings, loadSessions, saveSessions, saveSettings } from "./pomodoroSettings";
import type { PomodoroSettings, Sessions } from "./pomodoroSettings";

export interface ImportBundle {
  cards: Card[];
  archived: Card[];
  lists: TaskList[];
  pomodoroSessions: Sessions;
  pomodoroSettings: PomodoroSettings | null;
}

export type ParseResult = { ok: true; bundle: ImportBundle } | { ok: false; error: string };
export type ImportMode = "merge" | "replace";

const STATUSES: CardStatus[] = ["urgent", "pressing", "lenient"];
const STAGES: CardStage[] = ["todo", "inprogress", "done"];
const REPEATS: Recurrence[] = ["daily", "weekly", "monthly"];
const LIST_TYPES: ListType[] = ["checkbox", "bullet", "numeric"];

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);

export function sanitizeCard(raw: unknown): Card | null {
  if (!isObj(raw) || typeof raw.id !== "string" || typeof raw.title !== "string") return null;
  const subcards = Array.isArray(raw.subcards) ? raw.subcards : [];
  const links = Array.isArray(raw.links) ? raw.links : [];
  const card: Card = {
    id: raw.id,
    title: raw.title,
    desc: str(raw.desc),
    status: STATUSES.includes(raw.status as CardStatus) ? (raw.status as CardStatus) : "lenient",
    stage: STAGES.includes(raw.stage as CardStage) ? (raw.stage as CardStage) : "todo",
    dueDate: str(raw.dueDate),
    subcards: subcards.filter(isObj).map((s) => ({
      id: str(s.id, crypto.randomUUID()),
      title: str(s.title),
      done: s.done === true,
    })),
    links: links.filter(isObj).map((l) => ({
      id: str(l.id, crypto.randomUUID()),
      url: str(l.url),
      title: str(l.title),
    })),
  };
  if (Array.isArray(raw.tags)) {
    card.tags = raw.tags
      .filter((t): t is string => typeof t === "string")
      .map(normalizeTag)
      .filter(Boolean);
  }
  if (REPEATS.includes(raw.repeat as Recurrence)) card.repeat = raw.repeat as Recurrence;
  if (typeof raw.completedAt === "string") card.completedAt = raw.completedAt;
  if (typeof raw.archivedAt === "string") card.archivedAt = raw.archivedAt;
  return card;
}

export function sanitizeList(raw: unknown): TaskList | null {
  if (!isObj(raw) || typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  const items = Array.isArray(raw.items) ? raw.items : [];
  return {
    id: raw.id,
    name: raw.name,
    type: LIST_TYPES.includes(raw.type as ListType) ? (raw.type as ListType) : "checkbox",
    items: items.filter(isObj).map((i) => ({
      id: str(i.id, crypto.randomUUID()),
      text: str(i.text),
      done: i.done === true,
    })),
  };
}

function sanitizeAll<T>(raw: unknown, one: (v: unknown) => T | null): T[] {
  return Array.isArray(raw) ? raw.map(one).filter((v): v is T => v !== null) : [];
}

/** Parses and validates the text of a file produced by exportJSON. */
export function parseImport(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  if (!isObj(data)) return { ok: false, error: "That file is not an Iris export." };
  // An older export needs no upgrade step here: every field is sanitized below.
  if (typeof data.version === "number" && data.version > SCHEMA_VERSION) {
    return { ok: false, error: "This export is from a newer version of Iris." };
  }
  if (!("cards" in data) && !("lists" in data) && !("archived" in data)) {
    return { ok: false, error: "That file is not an Iris export." };
  }

  const sessions: Sessions = {};
  if (isObj(data.pomodoroSessions)) {
    for (const [id, n] of Object.entries(data.pomodoroSessions)) {
      if (typeof n === "number" && n > 0) sessions[id] = Math.floor(n);
    }
  }

  return {
    ok: true,
    bundle: {
      cards: sanitizeAll(data.cards, sanitizeCard),
      archived: sanitizeAll(data.archived, sanitizeCard),
      lists: sanitizeAll(data.lists, sanitizeList),
      pomodoroSessions: sessions,
      pomodoroSettings: isObj(data.pomodoroSettings)
        ? normalizeSettings(data.pomodoroSettings)
        : null,
    },
  };
}

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const ids = new Set(current.map((x) => x.id));
  return [...current, ...incoming.filter((x) => !ids.has(x.id))];
}

/**
 * Writes an import bundle to localStorage.
 * merge: keeps existing items and adds ones whose id is new.
 * replace: overwrites everything the file contains.
 */
export function applyImport(bundle: ImportBundle, mode: ImportMode): void {
  if (mode === "replace") {
    save("cards", bundle.cards);
    save("archived", bundle.archived);
    save("lists", bundle.lists);
    saveSessions(bundle.pomodoroSessions);
    if (bundle.pomodoroSettings) saveSettings(bundle.pomodoroSettings);
    return;
  }

  const cards = load<Card[]>("cards", [], isCardArray);
  const archived = load<Card[]>("archived", [], isCardArray);
  const lists = load<TaskList[]>("lists", [], isArray as (v: unknown) => v is TaskList[]);
  const seen = new Set([...cards, ...archived].map((c) => c.id));

  save("cards", [...cards, ...bundle.cards.filter((c) => !seen.has(c.id))]);
  save(
    "archived",
    mergeById(
      archived,
      bundle.archived.filter((c) => !seen.has(c.id)),
    ),
  );
  save("lists", mergeById(lists, bundle.lists));

  const sessions = loadSessions();
  for (const [id, n] of Object.entries(bundle.pomodoroSessions)) {
    sessions[id] = Math.max(sessions[id] ?? 0, n);
  }
  saveSessions(sessions);
}

export function countBundle(b: ImportBundle): { cards: number; archived: number; lists: number } {
  return { cards: b.cards.length, archived: b.archived.length, lists: b.lists.length };
}
