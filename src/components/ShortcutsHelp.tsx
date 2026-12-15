import { useEffect, useRef, CSSProperties } from "react";
import { X } from "lucide-react";
import { SHORTCUTS } from "../utils/shortcuts";
import { useFocusTrap } from "../utils/useFocusTrap";
import { useIsMobile } from "../utils/useMediaQuery";
import { SHEET_MODAL, SHEET_OVERLAY } from "../utils/sheetStyles";

interface ShortcutsHelpProps {
  onClose: () => void;
}

export default function ShortcutsHelp({ onClose }: ShortcutsHelpProps) {
  const mobile = useIsMobile();
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, onClose);

  // "?" toggles the overlay. Escape is handled by the focus trap.
  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (e.key === "?") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div
      style={mobile ? { ...s.overlay, ...SHEET_OVERLAY } : s.overlay}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        style={mobile ? { ...s.modal, ...SHEET_MODAL } : s.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="keys-title"
      >
        <div style={s.header}>
          <span id="keys-title" style={s.heading}>
            Keyboard shortcuts
          </span>
          <button style={s.closeBtn} onClick={onClose} aria-label="Close shortcuts">
            <X size={15} />
          </button>
        </div>
        <ul style={s.list}>
          {SHORTCUTS.map((sc) => (
            <li key={sc.action} style={s.row}>
              <span style={s.label}>{sc.label}</span>
              <span style={s.keys}>
                {sc.keys.map((k) => (
                  <kbd key={k} style={s.kbd}>
                    {k}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.65)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    backdropFilter: "blur(3px)",
  },
  modal: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-lg)",
    width: 360,
    maxWidth: "95vw",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "15px 20px",
    borderBottom: "1px solid var(--border)",
  },
  heading: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 13,
    color: "var(--text)",
    letterSpacing: "0.04em",
  },
  closeBtn: {
    background: "none",
    border: "none",
    color: "var(--muted)",
    padding: 4,
    display: "flex",
    cursor: "pointer",
  },
  list: {
    listStyle: "none",
    margin: 0,
    padding: "14px 20px 18px",
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  row: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: 13, color: "var(--text)" },
  keys: { display: "flex", gap: 4 },
  kbd: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    color: "var(--muted)",
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderRadius: 4,
    padding: "1px 7px",
    minWidth: 22,
    textAlign: "center",
  },
};
