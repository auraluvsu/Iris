// Single entry point for localStorage. Reads never throw: a missing key, bad JSON,
// or a value that fails validation all return the fallback.

export const SCHEMA_VERSION = 1
const VERSION_KEY = 'schemaVersion'

type Validator<T> = (value: unknown) => value is T

export function load<T>(key: string, fallback: T, validate?: Validator<T>): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (parsed === null || parsed === undefined) return fallback
    if (validate && !validate(parsed)) return fallback
    return parsed as T
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or unavailable. The in-memory state still works for this session.
  }
}

export const isArray = (value: unknown): value is unknown[] => Array.isArray(value)

export function isCardArray(value: unknown): value is import('../types').Card[] {
  return (
    Array.isArray(value) &&
    value.every(
      (c) =>
        typeof c === 'object' &&
        c !== null &&
        typeof (c as { id?: unknown }).id === 'string' &&
        typeof (c as { title?: unknown }).title === 'string',
    )
  )
}

export function getSchemaVersion(): number {
  return load<number>(VERSION_KEY, 0, (v): v is number => typeof v === 'number')
}

/** Stamps the current schema version. Call once at startup. */
export function ensureSchemaVersion(): void {
  if (getSchemaVersion() !== SCHEMA_VERSION) save(VERSION_KEY, SCHEMA_VERSION)
}
