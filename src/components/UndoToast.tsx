import { useEffect, useRef, CSSProperties } from "react";
import { useIsMobile } from "../utils/useMediaQuery";

interface UndoToastProps {
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
  /** Milliseconds before the toast hides itself. */
  duration?: number;
}

export default function UndoToast({ message, onUndo, onDismiss, duration = 6000 }: UndoToastProps) {
  const mobile = useIsMobile();
  // Keep the latest callback in a ref so a parent re-render does not restart the timer.
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  });

  useEffect(() => {
    const t = setTimeout(() => dismissRef.current(), duration);
    return () => clearTimeout(t);
  }, [message, duration]);

  return (
    <div
      role="status"
      aria-live="polite"
      style={mobile ? { ...s.toast, ...s.toastMobile } : s.toast}
    >
      <span style={s.message}>{message}</span>
      <button
        style={s.undo}
        onClick={() => {
          onUndo();
          onDismiss();
        }}
      >
        Undo
      </button>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  toast: {
    position: "fixed",
    left: "50%",
    bottom: 24,
    transform: "translateX(-50%)",
    display: "flex",
    alignItems: "center",
    gap: 14,
    padding: "10px 14px",
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
    zIndex: 120,
    maxWidth: "90vw",
  },
  // Clear of the bottom tab bar.
  toastMobile: { bottom: "calc(72px + env(safe-area-inset-bottom, 0px))" },
  message: {
    fontSize: 13,
    color: "var(--text)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  undo: {
    background: "none",
    border: "none",
    color: "var(--jade)",
    fontFamily: "'DM Mono', monospace",
    fontSize: 12,
    letterSpacing: "0.04em",
    cursor: "pointer",
    padding: "2px 4px",
  },
};
