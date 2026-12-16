import { useEffect, useRef, useState, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps keyboard focus inside a dialog while it is mounted.
 * - Moves focus into the dialog (unless something inside already has it).
 * - Wraps Tab and Shift+Tab at the ends.
 * - Calls `onEscape` on Escape, if given.
 * - Returns focus to the previously focused element when the dialog unmounts.
 *
 * Keys are handled on the document, not the dialog element, so Escape and Tab still work
 * if something else (for example a drag-and-drop library restoring focus) moves focus out.
 */
export function useFocusTrap<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onEscape?: () => void,
): void {
  // Latest callback in a ref so an inline function does not re-run the effect and lose the saved focus.
  const escapeRef = useRef(onEscape);
  useEffect(() => {
    escapeRef.current = onEscape;
  });

  // Read during the first render, before children such as an autofocused input take focus,
  // so we remember the element that opened the dialog rather than something inside it.
  const [previous] = useState<HTMLElement | null>(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement : null,
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const focusables = (): HTMLElement[] => [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];

    if (!el.contains(document.activeElement)) {
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
      (focusables()[0] ?? el).focus();
    }

    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === "Escape" && escapeRef.current) {
        e.stopPropagation();
        escapeRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !el.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !el.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
  }, [ref, previous]);
}
