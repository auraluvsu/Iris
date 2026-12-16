import type { CSSProperties } from "react";

/** Overlay override: dock the dialog to the bottom of the screen. */
export const SHEET_OVERLAY: CSSProperties = { alignItems: "flex-end" };

/**
 * Dialog override for phones: full width, rounded only on top, sized with dvh so the
 * mobile browser toolbar does not cover its bottom edge, and clear of the home indicator.
 */
export const SHEET_MODAL: CSSProperties = {
  width: "100%",
  maxWidth: "100%",
  maxHeight: "94dvh",
  borderRadius: "var(--radius-lg) var(--radius-lg) 0 0",
  borderBottom: "none",
  paddingBottom: "env(safe-area-inset-bottom, 0px)",
};
