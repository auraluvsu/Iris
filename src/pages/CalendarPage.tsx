import { useEffect, useMemo, useState, CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import CardModal from "../components/CardModal";
import { groupByDue, monthGrid, monthLabel, shiftMonth } from "../utils/calendar";
import { toDateString } from "../utils/recurrence";
import { upsertCard } from "../utils/cardOps";
import { collectTags } from "../utils/tags";
import { load, save, isCardArray, onReplaced } from "../utils/storage";
import { useIsMobile } from "../utils/useMediaQuery";
import type { Card } from "../types";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_PER_DAY = 3;

const STATUS_COLOR: Record<string, string> = {
  urgent: "var(--urgent)",
  pressing: "var(--pressing)",
  lenient: "var(--lenient)",
};

interface ModalState {
  card?: Partial<Card>;
}

export default function CalendarPage() {
  const now = new Date();
  const mobile = useIsMobile();
  const [cursor, setCursor] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [cards, setCards] = useState<Card[]>(() => load("cards", [], isCardArray));
  const [modal, setModal] = useState<ModalState | null>(null);
  const [selected, setSelected] = useState(() => toDateString(now));

  useEffect(() => onReplaced(() => setCards(load("cards", [], isCardArray))), []);

  const today = toDateString(now);
  const weeks = useMemo(() => monthGrid(cursor.year, cursor.month), [cursor.year, cursor.month]);
  const byDate = useMemo(() => groupByDue(cards), [cards]);
  const undated = cards.filter((c) => !c.dueDate && c.stage !== "done").length;

  const go = (delta: number): void => setCursor((c) => shiftMonth(c.year, c.month, delta));

  const saveCard = (card: Card): void => {
    const updated = upsertCard(cards, card);
    setCards(updated);
    save("cards", updated);
  };

  const selectedCards = byDate[selected] ?? [];

  return (
    <div style={{ ...s.page, ...(mobile ? s.pageMobile : {}) }}>
      <div style={s.topRow}>
        <div style={s.titleArea}>
          <h1 style={s.pageTitle}>{monthLabel(cursor.year, cursor.month)}</h1>
          {undated > 0 && <span style={s.note}>{undated} active without a due date</span>}
        </div>
        <div style={s.nav}>
          <button style={s.navBtn} onClick={() => go(-1)} aria-label="Previous month">
            <ChevronLeft size={14} />
          </button>
          <button
            style={s.navBtn}
            onClick={() => setCursor({ year: now.getFullYear(), month: now.getMonth() })}
          >
            Today
          </button>
          <button style={s.navBtn} onClick={() => go(1)} aria-label="Next month">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {mobile && (
        <>
          <div style={s.miniGrid} aria-label="Pick a day">
            {WEEKDAYS.map((d) => (
              <div key={d} style={s.miniWeekday} aria-hidden="true">
                {d[0]}
              </div>
            ))}
            {weeks.flat().map((date) => {
              const inMonth = Number(date.slice(5, 7)) - 1 === cursor.month;
              const dayCards = byDate[date] ?? [];
              const on = date === selected;
              return (
                <button
                  key={date}
                  onClick={() => setSelected(date)}
                  aria-pressed={on}
                  aria-label={`${new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}, ${dayCards.length} ${dayCards.length === 1 ? "card" : "cards"}`}
                  style={{
                    ...s.miniDay,
                    opacity: inMonth ? 1 : 0.4,
                    background: on ? "var(--jade)" : "var(--surface)",
                    color: on ? "var(--on-jade)" : date === today ? "var(--jade)" : "var(--text)",
                    borderColor: date === today && !on ? "var(--jade)" : "var(--border)",
                  }}
                >
                  {Number(date.slice(8))}
                  <span style={s.dots} aria-hidden="true">
                    {dayCards.slice(0, 3).map((c) => (
                      <span
                        key={c.id}
                        style={{
                          ...s.dot,
                          background: on
                            ? "var(--on-jade)"
                            : (STATUS_COLOR[c.status] ?? "var(--faint)"),
                        }}
                      />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>

          <section style={s.agenda} aria-label="Selected day">
            <div style={s.agendaHead}>
              <h2 style={s.agendaTitle}>
                {new Date(selected + "T00:00:00").toLocaleDateString("en-GB", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </h2>
              <button style={s.agendaAdd} onClick={() => setModal({ card: { dueDate: selected } })}>
                <Plus size={14} /> Add card
              </button>
            </div>
            {selectedCards.length === 0 && <p style={s.empty}>Nothing due this day.</p>}
            {selectedCards.map((c) => (
              <button
                key={c.id}
                onClick={() => setModal({ card: c })}
                style={{
                  ...s.agendaCard,
                  borderLeftColor: STATUS_COLOR[c.status] ?? "var(--faint)",
                  textDecoration: c.stage === "done" ? "line-through" : "none",
                  opacity: c.stage === "done" ? 0.6 : 1,
                }}
              >
                {c.title}
              </button>
            ))}
          </section>
        </>
      )}

      {!mobile && (
        <div style={s.grid} role="grid" aria-label="Cards by due date">
          {WEEKDAYS.map((d) => (
            <div key={d} style={s.weekday} role="columnheader">
              {d}
            </div>
          ))}
          {weeks.flat().map((date) => {
            const inMonth = Number(date.slice(5, 7)) - 1 === cursor.month;
            const dayCards = byDate[date] ?? [];
            return (
              <div
                key={date}
                role="gridcell"
                aria-label={new Date(date + "T00:00:00").toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                style={{
                  ...s.cell,
                  opacity: inMonth ? 1 : 0.45,
                  outline: date === today ? "1px solid var(--jade)" : "none",
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setModal({ card: { dueDate: date } });
                }}
              >
                <span
                  style={{
                    ...s.dayNum,
                    color: date === today ? "var(--jade)" : "var(--muted)",
                  }}
                >
                  {Number(date.slice(8))}
                </span>
                {dayCards.slice(0, MAX_PER_DAY).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setModal({ card: c })}
                    title={c.title}
                    style={{
                      ...s.chip,
                      borderLeftColor: STATUS_COLOR[c.status] ?? "var(--faint)",
                      textDecoration: c.stage === "done" ? "line-through" : "none",
                      opacity: c.stage === "done" ? 0.6 : 1,
                    }}
                  >
                    {c.title}
                  </button>
                ))}
                {dayCards.length > MAX_PER_DAY && (
                  <span style={s.more}>+{dayCards.length - MAX_PER_DAY} more</span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modal !== null && (
        <CardModal
          card={modal.card}
          onSave={saveCard}
          onClose={() => setModal(null)}
          tagSuggestions={collectTags(cards)}
        />
      )}
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  page: {
    padding: "20px 24px",
    display: "flex",
    flexDirection: "column",
    gap: 16,
    flex: 1,
    minHeight: 0,
    overflow: "auto",
  },
  pageMobile: {
    padding: "12px 12px calc(16px + env(safe-area-inset-bottom, 0px))",
    gap: 12,
  },
  topRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  miniGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    gap: 4,
  },
  miniWeekday: {
    textAlign: "center",
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    color: "var(--faint)",
    paddingBottom: 2,
  },
  miniDay: {
    minHeight: 46,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    border: "1px solid",
    borderRadius: "var(--radius)",
    fontFamily: "'DM Mono', monospace",
    fontSize: 13,
    cursor: "pointer",
  },
  dots: { display: "flex", gap: 3, height: 5 },
  dot: { width: 5, height: 5, borderRadius: "50%" },
  agenda: { display: "flex", flexDirection: "column", gap: 8 },
  agendaHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },
  agendaTitle: { margin: 0, fontSize: 15, fontWeight: 500, color: "var(--text)" },
  agendaAdd: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    minHeight: 40,
    padding: "0 12px",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--jade-text)",
    fontFamily: "'DM Mono', monospace",
    fontSize: 12,
    cursor: "pointer",
  },
  agendaCard: {
    textAlign: "left",
    minHeight: 48,
    padding: "0 12px",
    background: "var(--elevated)",
    border: "none",
    borderLeft: "3px solid",
    borderRadius: "var(--radius)",
    color: "var(--text)",
    fontSize: 14,
    cursor: "pointer",
  },
  empty: { margin: 0, fontFamily: "'DM Mono', monospace", fontSize: 12, color: "var(--muted)" },
  titleArea: { display: "flex", alignItems: "baseline", gap: 12 },
  pageTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 500,
    color: "var(--text)",
  },
  note: { fontFamily: "'DM Mono', monospace", fontSize: 11, color: "var(--faint)" },
  nav: { display: "flex", gap: 6 },
  navBtn: {
    display: "flex",
    alignItems: "center",
    background: "none",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--muted)",
    padding: "5px 10px",
    minHeight: 36,
    fontSize: 12,
    fontFamily: "'DM Mono', monospace",
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
    gap: 6,
  },
  weekday: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    color: "var(--faint)",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    padding: "0 4px",
  },
  cell: {
    minHeight: 96,
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: 6,
    display: "flex",
    flexDirection: "column",
    gap: 3,
    cursor: "pointer",
  },
  dayNum: { fontFamily: "'DM Mono', monospace", fontSize: 11 },
  chip: {
    textAlign: "left",
    background: "var(--elevated)",
    border: "none",
    borderLeft: "3px solid",
    borderRadius: 3,
    color: "var(--text)",
    fontSize: 11,
    padding: "2px 5px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    cursor: "pointer",
  },
  more: { fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--faint)" },
};
