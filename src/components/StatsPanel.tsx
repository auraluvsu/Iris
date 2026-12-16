import { useMemo, useRef, CSSProperties } from "react";
import { X } from "lucide-react";
import { usePomodoro } from "../types.constants";
import { useFocusTrap } from "../utils/useFocusTrap";
import { load, isCardArray } from "../utils/storage";
import { completionsByDay, sessionsByCard, undatedDoneCount } from "../utils/stats";
import type { Card } from "../types";
import { useIsMobile } from "../utils/useMediaQuery";
import { SHEET_MODAL, SHEET_OVERLAY } from "../utils/sheetStyles";

interface StatsPanelProps {
  onClose: () => void;
}

export default function StatsPanel({ onClose }: StatsPanelProps) {
  const mobile = useIsMobile();
  const { sessions } = usePomodoro();

  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, onClose);

  const { days, top, total, undated } = useMemo(() => {
    const cards = [
      ...load<Card[]>("cards", [], isCardArray),
      ...load<Card[]>("archived", [], isCardArray),
    ];
    const days = completionsByDay(cards, 7);
    return {
      days,
      top: sessionsByCard(cards, sessions),
      total: days.reduce((n, d) => n + d.count, 0),
      undated: undatedDoneCount(cards),
    };
  }, [sessions]);

  const max = Math.max(1, ...days.map((d) => d.count));
  const topMax = Math.max(1, ...top.map((t) => t.sessions));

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
        aria-labelledby="stats-title"
      >
        <div style={s.header}>
          <span id="stats-title" style={s.heading}>
            Last 7 days
          </span>
          <button style={s.closeBtn} onClick={onClose} aria-label="Close stats">
            <X size={15} />
          </button>
        </div>

        <div style={s.body}>
          <section style={s.section}>
            <h2 style={s.sectionTitle}>
              Cards completed <span style={s.total}>{total}</span>
            </h2>
            <div
              style={s.bars}
              role="img"
              aria-label={`${total} cards completed in the last 7 days`}
            >
              {days.map((d) => (
                <div key={d.date} style={s.barCol}>
                  <span style={s.barValue}>{d.count || ""}</span>
                  <div
                    style={{
                      ...s.bar,
                      height: `${(d.count / max) * 80}px`,
                      minHeight: d.count ? 4 : 1,
                      background: d.count ? "var(--jade)" : "var(--border)",
                    }}
                  />
                  <span style={s.barLabel}>
                    {new Date(d.date + "T00:00:00").toLocaleDateString("en-GB", {
                      weekday: "short",
                    })}
                  </span>
                </div>
              ))}
            </div>
            {undated > 0 && (
              <p style={s.hint}>
                {undated} done {undated === 1 ? "card has" : "cards have"} no completion date
                (finished before dates were recorded), so{" "}
                {undated === 1 ? "it isn't" : "they aren't"} counted here.
              </p>
            )}
          </section>

          <section style={s.section}>
            <h2 style={s.sectionTitle}>Pomodoro sessions per card</h2>
            {top.length === 0 ? (
              <p style={s.hint}>No sessions yet. Start a timer on a card.</p>
            ) : (
              <ul style={s.list}>
                {top.map((t) => (
                  <li key={t.id} style={s.listRow}>
                    <span style={s.cardTitle} title={t.title}>
                      {t.title}
                    </span>
                    <div style={s.track}>
                      <div
                        style={{
                          ...s.fill,
                          width: `${(t.sessions / topMax) * 100}%`,
                        }}
                      />
                    </div>
                    <span style={s.sessionCount}>{t.sessions}🍅</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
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
    width: 480,
    maxWidth: "95vw",
    maxHeight: "92vh",
    display: "flex",
    flexDirection: "column",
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
  body: {
    padding: "18px 20px",
    display: "flex",
    flexDirection: "column",
    gap: 24,
    overflowY: "auto",
  },
  section: { display: "flex", flexDirection: "column", gap: 10 },
  sectionTitle: {
    margin: 0,
    display: "flex",
    gap: 8,
    alignItems: "baseline",
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    fontWeight: 400,
    color: "var(--muted)",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  total: { color: "var(--jade)", fontSize: 13 },
  bars: { display: "flex", gap: 8, alignItems: "flex-end", height: 118 },
  barCol: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
  },
  bar: { width: "100%", borderRadius: 3 },
  barValue: { fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--muted)", height: 12 },
  barLabel: { fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--faint)" },
  hint: { margin: 0, fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--faint)" },
  list: {
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  },
  listRow: { display: "flex", alignItems: "center", gap: 10 },
  cardTitle: {
    width: 140,
    fontSize: 12,
    color: "var(--text)",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  track: { flex: 1, height: 6, background: "var(--border)", borderRadius: 3, overflow: "hidden" },
  fill: { height: "100%", background: "var(--jade)" },
  sessionCount: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    color: "var(--muted)",
    width: 36,
    textAlign: "right",
  },
};
