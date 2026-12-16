export type ShortcutAction =
  | "new-card"
  | "focus"
  | "search"
  | "page-tasks"
  | "page-lists"
  | "page-calendar"
  | "timer-toggle"
  | "settings"
  | "help";

export interface ShortcutInfo {
  keys: string[];
  action: ShortcutAction;
  label: string;
}

/** Single source for both the key handler and the help overlay. */
export const SHORTCUTS: ShortcutInfo[] = [
  { keys: ["/", "n"], action: "new-card", label: "New card" },
  { keys: ["s"], action: "search", label: "Search cards" },
  { keys: ["f"], action: "focus", label: "Open Focus mode" },
  { keys: ["p"], action: "timer-toggle", label: "Pause or resume the timer" },
  { keys: ["1"], action: "page-tasks", label: "Go to Cards" },
  { keys: ["2"], action: "page-lists", label: "Go to Lists" },
  { keys: ["3"], action: "page-calendar", label: "Go to Calendar" },
  { keys: [","], action: "settings", label: "Open Settings" },
  { keys: ["?"], action: "help", label: "Show this help" },
];

export interface KeyInfo {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** The event target, used to ignore typing in form fields. */
  target: { tagName?: string; isContentEditable?: boolean } | null;
}

const TYPING_TAGS = ["INPUT", "TEXTAREA", "SELECT"];

/** Maps a key press to an action, or null when it should be ignored. */
export function shortcutAction(e: KeyInfo): ShortcutAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const tag = e.target?.tagName?.toUpperCase();
  if ((tag && TYPING_TAGS.includes(tag)) || e.target?.isContentEditable) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  return SHORTCUTS.find((s) => s.keys.includes(key))?.action ?? null;
}

/** Adapts a DOM keyboard event to the shape `shortcutAction` expects. */
export function keyInfo(e: KeyboardEvent): KeyInfo {
  return {
    key: e.key,
    ctrlKey: e.ctrlKey,
    metaKey: e.metaKey,
    altKey: e.altKey,
    target: e.target as KeyInfo["target"],
  };
}

/** True when a modal dialog is open, so page-level shortcuts should stand down. */
export function isOverlayOpen(doc: Document = document): boolean {
  return doc.querySelector('[aria-modal="true"], .modal-enter') !== null;
}
