import { createContext, useContext } from "react";
import type { AccountUser } from "./auth";

export interface AccountContextType {
  /** Null when signed out. Kept while offline, so a dropped connection is not a sign-out. */
  user: AccountUser | null;
  /** Reads the session again. Call after anything that signs the user in. */
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

export const AccountCtx = createContext<AccountContextType | null>(null);

export function useAccount(): AccountContextType {
  const ctx = useContext(AccountCtx);
  if (!ctx) throw new Error("useAccount must be used within AccountProvider");
  return ctx;
}
