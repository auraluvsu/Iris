import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { fetchUser, signOut as endSession, VERIFIER_PARAM, type AccountUser } from "./auth";
import { accountsEnabled } from "./neon";
import { load, save } from "./storage";
import { AccountCtx } from "./useAccount";

const ACCOUNT_KEY = "account";

function isUser(value: unknown): value is AccountUser {
  const u = value as Partial<AccountUser>;
  return typeof value === "object" && typeof u.id === "string" && typeof u.email === "string";
}

const loadUser = (): AccountUser | null =>
  accountsEnabled ? load<AccountUser | null>(ACCOUNT_KEY, null, isUser) : null;

const returningFromGoogle = (): boolean =>
  new URLSearchParams(window.location.search).has(VERIFIER_PARAM);

/** Tracks who is signed in. The last known user is stored so the app also starts offline. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AccountUser | null>(loadUser);

  const remember = useCallback((next: AccountUser | null): void => {
    save(ACCOUNT_KEY, next);
    // Keep the same object for the same person, so effects that depend on it do not re-run.
    setUser((prev) => (prev?.id === next?.id && prev?.email === next?.email ? prev : next));
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    remember(await fetchUser());
  }, [remember]);

  const signOut = useCallback(async (): Promise<void> => {
    await endSession();
    remember(null);
  }, [remember]);

  useEffect(() => {
    // Signed-out visitors have nothing to check, so they make no request.
    if (!accountsEnabled || (!loadUser() && !returningFromGoogle())) return;
    fetchUser()
      .then(remember)
      .catch(() => {
        // Offline. Keep the stored user and check again next time.
      });
  }, [remember]);

  const value = useMemo(() => ({ user, refresh, signOut }), [user, refresh, signOut]);
  return <AccountCtx.Provider value={value}>{children}</AccountCtx.Provider>;
}
