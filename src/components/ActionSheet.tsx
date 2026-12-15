import { CSSProperties, ReactNode, useRef } from "react";
import { useFocusTrap } from "../utils/useFocusTrap";

export interface SheetAction {
  /** Passed to `onSelect` when the action is chosen. */
  id: string;
  label: string;
  icon?: ReactNode;
  /** Styles the action as destructive. */
  danger?: boolean;
}

interface ActionSheetProps {
  title: string;
  actions: SheetAction[];
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** A bottom sheet of actions. Each action runs, then the sheet closes. */
export default function ActionSheet({ title, actions, onSelect, onClose }: ActionSheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onClose);

  return (
    <div
      style={s.overlay}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        style={s.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div style={s.grab} aria-hidden="true" />
        <p style={s.title}>{title}</p>
        {actions.map((a) => (
          <button
            key={a.id}
            style={{ ...s.action, color: a.danger ? "var(--urgent)" : "var(--text)" }}
            onClick={() => {
              onSelect(a.id);
              onClose();
            }}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
        <button style={{ ...s.action, ...s.cancel }} onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.55)",
    display: "flex",
    alignItems: "flex-end",
    zIndex: 110,
  },
  sheet: {
    width: "100%",
    background: "var(--surface)",
    borderTop: "1px solid var(--border)",
    borderRadius: "var(--radius-lg) var(--radius-lg) 0 0",
    padding: "8px 12px calc(12px + env(safe-area-inset-bottom, 0px))",
    display: "flex",
    flexDirection: "column",
    gap: 2,
    maxHeight: "80dvh",
    overflowY: "auto",
  },
  grab: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    background: "var(--border)",
    marginBottom: 6,
  },
  title: {
    margin: "0 4px 6px",
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    color: "var(--muted)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  action: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
    padding: "0 10px",
    background: "none",
    border: "none",
    borderRadius: "var(--radius)",
    fontSize: 15,
    textAlign: "left",
    cursor: "pointer",
  },
  cancel: {
    marginTop: 6,
    justifyContent: "center",
    background: "var(--elevated)",
    color: "var(--muted)",
  },
};
