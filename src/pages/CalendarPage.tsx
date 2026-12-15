import { useMemo, useState, CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import CardModal from "../components/CardModal";
import { groupByDue, monthGrid, monthLabel, shiftMonth } from "../utils/calendar";
import { toDateString } from "../utils/recurrence";
import { upsertCard } from "../utils/cardOps";
import { collectTags } from "../utils/tags";
import { load, save, isCardArray } from "../utils/storage";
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
  const [cursor, setCursor] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [cards, setCards] = useState<Card[]>(() =>
    load("cards", [], isCardArray),
  );
  const [modal, setModal] = useState<ModalState | null>(null);

  const today = toDateString(now);
  const weeks = useMemo(
    () => monthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );
  const byDate = useMemo(() => groupByDue(cards), [cards]);
  const undated = cards.filter((c) => !c.dueDate && c.stage !== "done").length;

  const go = (delta: number): void =>
    setCursor((c) => shiftMonth(c.year, c.month, delta));

  const saveCard = (card: Card): void => {
    const updated = upsertCard(cards, card);
    setCards(updated);
    save("cards", updated);
  };

  return (
    <div style={s.page}>
      <div style={s.topRow}>
        <div style={s.titleArea}>
          <h1 style={s.pageTitle}>{monthLabel(cursor.year, cursor.month)}</h1>
          {undated > 0 && (
            <span style={s.note}>{undated} active without a due date</span>
          )}
        </div>
        <div style={s.nav}>
          <button style={s.navBtn} onClick={() => go(-1)} aria-label="Previous month">
            <ChevronLeft size={14} />
          </button>
          <button
            style={s.navBtn}
            onClick={() =>
              setCursor({ year: now.getFullYear(), month: now.getMonth() })
            }
          >
            Today
          </button>
          <button style={s.navBtn} onClick={() => go(1)} aria-label="Next month">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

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
                if (e.target === e.currentTarget)
                  setModal({ card: { dueDate: date } });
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
    height: "calc(100vh - 52px)",
    overflow: "auto",
  },
  topRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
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
