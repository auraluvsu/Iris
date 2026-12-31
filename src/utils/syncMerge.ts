// Three-way merge for sync. Pure functions: no storage, no network.

/** Everything that syncs, keyed by "kind/id". */
export type Snapshot = Map<string, unknown>;

/** Fingerprints of the last state this device and the server agreed on. */
export type Base = Record<string, string>;

/** JSON with sorted keys. Postgres jsonb reorders keys, so plain JSON.stringify can't compare. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    typeof v === "object" && v !== null && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
}

/** A 53-bit hash (cyrb53). Storing hashes keeps the base from doubling localStorage use. */
export function fingerprint(value: unknown): string {
  const text = canonical(value);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export function toBase(snapshot: Snapshot): Base {
  return Object.fromEntries([...snapshot].map(([key, value]) => [key, fingerprint(value)]));
}

/** What changed between two snapshots. */
export function diff(from: Snapshot, to: Snapshot): { upserts: string[]; deletes: string[] } {
  return {
    upserts: [...to.keys()].filter(
      (k) => !from.has(k) || canonical(from.get(k)) !== canonical(to.get(k)),
    ),
    deletes: [...from.keys()].filter((k) => !to.has(k)),
  };
}

/**
 * Combines this device and the server, record by record:
 * - changed on one side only: take that side, including a deletion
 * - edited on one side and deleted on the other: keep the edit
 * - edited on both: this device wins, unless they never synced before. Then the server wins.
 */
export function merge(base: Base, local: Snapshot, remote: Snapshot): Snapshot {
  const merged: Snapshot = new Map();
  for (const key of new Set([...local.keys(), ...remote.keys()])) {
    const known: string | undefined = base[key];
    const l = local.has(key) ? fingerprint(local.get(key)) : undefined;
    const r = remote.has(key) ? fingerprint(remote.get(key)) : undefined;

    let useLocal: boolean;
    if (l === known) useLocal = false;
    else if (r === known) useLocal = true;
    else if (l === undefined || r === undefined) useLocal = l !== undefined;
    else useLocal = known !== undefined;

    const source = useLocal ? local : remote;
    if (source.has(key)) merged.set(key, source.get(key));
  }
  return merged;
}
