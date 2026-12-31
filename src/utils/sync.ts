import { fetchUser } from "./auth";
import { load, save } from "./storage";
import { parseRows, readLocal, tidy, writeLocal } from "./syncData";
import { diff, merge, toBase, type Base } from "./syncMerge";
import { pull, push } from "./syncRemote";

const SYNC_KEY = "sync";

interface SyncState {
  /** Whose data this device holds. Kept after signing out. */
  userId: string;
  base: Base;
}

function isSyncState(value: unknown): value is SyncState {
  const s = value as Partial<SyncState>;
  return typeof value === "object" && typeof s.userId === "string" && typeof s.base === "object";
}

const loadState = (): SyncState | null => load<SyncState | null>(SYNC_KEY, null, isSyncState);
const saveState = (state: SyncState | null): void => save(SYNC_KEY, state);

/** True when this device still holds data that belongs to a different account. */
export function heldByAnother(userId: string): boolean {
  const state = loadState();
  return state !== null && state.userId !== userId;
}

/** Hands this device to `userId`, either adding its data to that account or dropping it. */
export function takeOver(userId: string, keepData: boolean): void {
  if (!keepData) writeLocal(new Map());
  saveState({ userId, base: {} });
}

/** Removes synced data from this device. The account keeps its copy. */
export function clearDevice(): void {
  // Forget the base first. Otherwise the emptied lists would look like deletions to sync.
  saveState(null);
  writeLocal(new Map());
}

export function hasLocalChanges(): boolean {
  const state = loadState();
  const { snapshot, intact } = readLocal();
  if (!state || !intact) return true;
  const now = toBase(snapshot);
  const keys = new Set([...Object.keys(now), ...Object.keys(state.base)]);
  return [...keys].some((key) => now[key] !== state.base[key]);
}

/** Brings this device and the account to the same state. */
export async function syncOnce(userId: string): Promise<void> {
  // Another tab may have switched accounts. Requests carry the session's token, not `userId`.
  if ((await fetchUser())?.id !== userId) throw new Error("The session belongs to someone else");
  const remote = parseRows(await pull());

  // No awaits from here to saveState: an edit made in between would be lost.
  if (heldByAnother(userId)) throw new Error("This device holds data from another account");
  const local = readLocal();
  const base = local.intact ? (loadState()?.base ?? {}) : {};
  const merged = tidy(merge(base, local.snapshot, remote));
  writeLocal(merged);
  const written = diff(merged, readLocal().snapshot);
  if (written.upserts.length + written.deletes.length > 0) {
    // Storage is full. Recording this as synced would later delete the missing items everywhere.
    throw new Error("This browser is out of storage space");
  }
  // Everything the server had is now here, so it is the common ground even if the push fails.
  saveState({ userId, base: toBase(remote) });

  await push(remote, merged);
  saveState({ userId, base: toBase(merged) });
}
