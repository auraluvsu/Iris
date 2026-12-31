// Single entry point for localStorage. Reads never throw: a missing key, bad JSON,
// or a value that fails validation all return the fallback.

// Bump SCHEMA_VERSION only for a breaking change to a stored shape, and add the matching
// entry to MIGRATIONS in the same commit. Exports (exportData.ts) and the "newer version"
// check on import (importData.ts) read this constant too.
export const SCHEMA_VERSION = 1;
const VERSION_KEY = "schemaVersion";

/** Upgrades stored data by one version. Reads and writes through load() and save(). */
export type Migration = () => void;

/**
 * Migrations keyed by the version they upgrade FROM: MIGRATIONS[1] turns version 1 data
 * into version 2 data. There are none yet. Version 0 (never stamped) is the same shape as 1.
 */
export const MIGRATIONS: Record<number, Migration> = {};

type Validator<T> = (value: unknown) => value is T;

export function load<T>(key: string, fallback: T, validate?: Validator<T>): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || parsed === undefined) return fallback;
    if (validate && !validate(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable. The in-memory state still works for this session.
  }
  events.dispatchEvent(new CustomEvent("saved", { detail: key }));
}

const events = new EventTarget();

/** Calls `listener` with the key after every save(). Returns a function that stops it. */
export function onSaved(listener: (key: string) => void): () => void {
  const handler = (e: Event): void => listener((e as CustomEvent<string>).detail);
  events.addEventListener("saved", handler);
  return () => events.removeEventListener("saved", handler);
}

/** Says that stored data was replaced underneath the pages that are showing it. */
export function announceReplaced(): void {
  events.dispatchEvent(new Event("replaced"));
}

/**
 * Calls `listener` when sync or another tab changed stored data, so a page can load it again
 * instead of saving its old copy over it. Returns a function that stops it.
 */
export function onReplaced(listener: () => void): () => void {
  events.addEventListener("replaced", listener);
  window.addEventListener("storage", listener);
  return () => {
    events.removeEventListener("replaced", listener);
    window.removeEventListener("storage", listener);
  };
}

export const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

export function isCardArray(value: unknown): value is import("../types").Card[] {
  return (
    Array.isArray(value) &&
    value.every(
      (c) =>
        typeof c === "object" &&
        c !== null &&
        typeof (c as { id?: unknown }).id === "string" &&
        typeof (c as { title?: unknown }).title === "string",
    )
  );
}

export function getSchemaVersion(): number {
  return load<number>(VERSION_KEY, 0, (v): v is number => typeof v === "number");
}

/**
 * Upgrades stored data to `target`, one version at a time, stamping after each step so a
 * failed migration is retried from where it stopped. Data written by a newer app is left
 * untouched and is not re-stamped, so going back and forth never downgrades it.
 */
export function runMigrations(
  migrations: Record<number, Migration> = MIGRATIONS,
  target = SCHEMA_VERSION,
): void {
  let version = getSchemaVersion();
  if (version > target) return;
  while (version < target) {
    try {
      migrations[version]?.();
    } catch (error) {
      console.error(`Iris: migration from schema version ${version} failed`, error);
      return;
    }
    version += 1;
    save(VERSION_KEY, version);
  }
}

/** Runs any pending migrations and stamps the current schema version. Call once at startup. */
export function ensureSchemaVersion(): void {
  runMigrations();
}
