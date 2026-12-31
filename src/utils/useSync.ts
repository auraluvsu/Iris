import { useCallback, useEffect, useRef, useState } from "react";
import { onSaved } from "./storage";
import { clearDevice, hasLocalChanges, heldByAnother, syncOnce, takeOver } from "./sync";
import { SYNCED_KEYS } from "./syncData";
import { useAccount } from "./useAccount";

export type SyncStatus =
  | "off"
  | "syncing"
  | "synced"
  | "failed"
  /** This device holds another account's data, so the user has to say what to do with it. */
  | "choose";

export interface Sync {
  status: SyncStatus;
  choose: (keepData: boolean) => void;
  /** Signs out. With `clear`, also removes the data here, but only once it is safely synced. */
  leave: (clear: boolean) => Promise<void>;
}

const SAVE_DELAY = 1500;
const REFRESH_AFTER = 30_000;

/** One sync at a time across tabs. They share localStorage, so two at once would conflict. */
async function exclusive(run: () => Promise<void>): Promise<void> {
  if (navigator.locks) await navigator.locks.request("iris-sync", run);
  else await run();
}

/** Keeps this device and the account in step while someone is signed in. */
export function useSync(): Sync {
  const { user, refresh, signOut } = useAccount();
  const userId = user?.id ?? null;
  const [status, setStatus] = useState<SyncStatus>("syncing");
  const userRef = useRef(userId);
  const lastRef = useRef(0);

  useEffect(() => {
    userRef.current = userId;
  }, [userId]);

  const sync = useCallback(async (id: string): Promise<boolean> => {
    let next: SyncStatus = "synced";
    try {
      await exclusive(async () => {
        if (userRef.current !== id) return;
        if (heldByAnother(id)) {
          next = "choose";
          return;
        }
        setStatus("syncing");
        await syncOnce(id);
        lastRef.current = Date.now();
      });
    } catch (error) {
      console.error("Iris: sync failed", error);
      next = "failed";
    }
    if (userRef.current === id) setStatus(next);
    return next === "synced";
  }, []);

  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = (delay: number): void => {
      clearTimeout(timer);
      timer = setTimeout(() => void sync(userId), delay);
    };
    const now = (): void => soon(0);
    const onVisibility = (): void => {
      const stale = Date.now() - lastRef.current > REFRESH_AFTER;
      if (hasLocalChanges() || (document.visibilityState === "visible" && stale)) soon(0);
    };

    now();
    const stopListening = onSaved((key) => {
      if (SYNCED_KEYS.includes(key) && hasLocalChanges()) soon(SAVE_DELAY);
    });
    window.addEventListener("online", now);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearTimeout(timer);
      stopListening();
      window.removeEventListener("online", now);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId, sync]);

  // A failed sync can mean the session ended. Asking again signs the user out if so.
  useEffect(() => {
    if (status !== "failed") return;
    refresh().catch(() => {
      // Offline. The "online" event starts the next try.
    });
  }, [status, refresh]);

  const choose = (keepData: boolean): void => {
    if (!userId) return;
    takeOver(userId, keepData);
    void sync(userId);
  };

  const leave = async (clear: boolean): Promise<void> => {
    if (!userId) return;
    const synced = await sync(userId);
    if (clear && (!synced || hasLocalChanges())) {
      throw new Error("Your latest changes are not saved to your account, so nothing was removed.");
    }
    await signOut();
    userRef.current = null;
    if (clear) clearDevice();
  };

  return { status: userId ? status : "off", choose, leave };
}
