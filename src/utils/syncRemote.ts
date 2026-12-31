import { getNeon } from "./neon";
import type { SyncRow } from "./syncData";
import { diff, type Snapshot } from "./syncMerge";

// Reads and writes public.records. Row-Level Security limits every call to the signed-in
// user's rows, and the database fills in user_id from the token. See db/migrations.

const KINDS = ["card", "list", "session", "setting"];
const WRITE_BATCH = 100;
const DELETE_BATCH = 50; // Ids go in the URL, which has a length limit.

const batches = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

const split = (key: string): { kind: string; id: string } => {
  const at = key.indexOf("/");
  return { kind: key.slice(0, at), id: key.slice(at + 1) };
};

async function pullKind(kind: string): Promise<SyncRow[]> {
  const neon = await getNeon();
  const rows: SyncRow[] = [];
  // Pages start after the last id seen. The server caps page size, and a short read would look
  // like deletions, so stop only when the server says nothing is left.
  for (;;) {
    let query = neon.from("records").select("kind,id,data", { count: "exact" }).eq("kind", kind);
    const last = rows[rows.length - 1] as SyncRow | undefined;
    if (last) query = query.gt("id", last.id);
    const { data, error, count } = await query.order("id");
    if (error) throw error;
    rows.push(...(data as SyncRow[]));
    if (count === null) throw new Error("The server did not say how many rows there are");
    if (data.length >= count) return rows;
    if (data.length === 0) throw new Error("The server stopped sending rows early");
  }
}

export async function pull(): Promise<SyncRow[]> {
  return (await Promise.all(KINDS.map(pullKind))).flat();
}

/** Sends only what differs between the server's state and the wanted state. */
export async function push(remote: Snapshot, wanted: Snapshot): Promise<void> {
  const { upserts, deletes } = diff(remote, wanted);
  if (upserts.length + deletes.length === 0) return;
  const neon = await getNeon();
  // Write before deleting. If this stops halfway, extra rows are safer than missing ones.
  for (const keys of batches(upserts, WRITE_BATCH)) {
    const rows = keys.map((key) => ({ ...split(key), data: wanted.get(key) }));
    const { error } = await neon.from("records").upsert(rows, { onConflict: "user_id,kind,id" });
    if (error) throw error;
  }
  for (const kind of KINDS) {
    const ids = deletes.map(split).filter((k) => k.kind === kind);
    for (const batch of batches(ids, DELETE_BATCH)) {
      const { error } = await neon
        .from("records")
        .delete()
        .eq("kind", kind)
        .in(
          "id",
          batch.map((k) => k.id),
        );
      if (error) throw error;
    }
  }
}
