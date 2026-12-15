import { CSSProperties, ReactNode } from "react";
import { CalendarDays, LayoutGrid, List } from "lucide-react";
import type { Page } from "./Topbar";

interface BottomNavProps {
  page: Page;
  setPage: (page: Page) => void;
}

const TABS: { page: Page; label: string; icon: ReactNode }[] = [
  { page: "tasks", label: "Cards", icon: <LayoutGrid size={20} /> },
  { page: "lists", label: "Lists", icon: <List size={20} /> },
  { page: "calendar", label: "Calendar", icon: <CalendarDays size={20} /> },
];

/** Page navigation for phones. Sits at the bottom, within thumb reach. */
export default function BottomNav({ page, setPage }: BottomNavProps) {
  return (
    <nav aria-label="Pages" style={s.nav}>
      {TABS.map((t) => {
        const active = page === t.page;
        return (
          <button
            key={t.page}
            onClick={() => setPage(t.page)}
            aria-current={active ? "page" : undefined}
            style={{ ...s.tab, color: active ? "var(--jade)" : "var(--muted)" }}
          >
            <span
              style={{
                ...s.pill,
                background: active ? "var(--jade-glow)" : "transparent",
              }}
            >
              {t.icon}
            </span>
            {t.label}
          </button>
        );
      })}
    </nav>
  );
}

const s: Record<string, CSSProperties> = {
  nav: {
    // Above the cards page's full-viewport fixed backdrop layer, below dialogs (z 100).
    position: "relative",
    zIndex: 20,
    display: "flex",
    flexShrink: 0,
    background: "var(--surface)",
    borderTop: "1px solid var(--border)",
    paddingBottom: "env(safe-area-inset-bottom, 0px)",
  },
  tab: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 2,
    minHeight: 56,
    padding: "6px 0 4px",
    background: "none",
    border: "none",
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    letterSpacing: "0.04em",
    cursor: "pointer",
  },
  pill: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 52,
    height: 28,
    borderRadius: 14,
    transition: "background 0.15s",
  },
};
