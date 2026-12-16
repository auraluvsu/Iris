import { useSyncExternalStore } from "react";

/** Phones and small portrait tablets. Wider screens keep the desktop layout. */
export const MOBILE_QUERY = "(max-width: 700px)";

/** Tracks a CSS media query. Returns false where matchMedia is unavailable (SSR, jsdom). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window.matchMedia !== "function") return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => typeof window.matchMedia === "function" && window.matchMedia(query).matches,
    () => false,
  );
}

export function useIsMobile(): boolean {
  return useMediaQuery(MOBILE_QUERY);
}
