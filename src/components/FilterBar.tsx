import { CSSProperties, ReactNode, RefObject, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useIsMobile } from "../utils/useMediaQuery";
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  type CardFilters,
} from "../utils/filterCards";
import type { CardStage, CardStatus } from "../types";
import type { DueState } from "../utils/dueDate";
import TagChip from "./TagChip";

interface FilterBarProps {
  filters: CardFilters;
  onChange: (filters: CardFilters) => void;
  tags: string[];
  matchCount: number;
  totalCount: number;
  searchRef?: RefObject<HTMLInputElement | null>;
}

const STATUS_OPTIONS: { value: CardStatus; label: string; color: string }[] = [
  { value: "urgent", label: "Urgent", color: "var(--urgent)" },
  { value: "pressing", label: "Pressing", color: "var(--pressing)" },
  { value: "lenient", label: "Lenient", color: "var(--lenient)" },
];

const STAGE_OPTIONS: { value: CardStage; label: string }[] = [
  { value: "todo", label: "Yet to Start" },
  { value: "inprogress", label: "Working On" },
  { value: "done", label: "Done" },
];

const DUE_OPTIONS: { value: DueState["state"]; label: string }[] = [
  { value: "overdue", label: "Due / overdue" },
  { value: "soon", label: "Within 5 days" },
  { value: "ok", label: "Later" },
  { value: "none", label: "No date" },
];

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

export default function FilterBar({
  filters,
  onChange,
  tags,
  matchCount,
  totalCount,
  searchRef,
}: FilterBarProps) {
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const active = hasActiveFilters(filters);
  const activeCount =
    filters.statuses.length + filters.stages.length + filters.due.length + filters.tags.length;

  const search = (
    <div style={{ ...s.searchWrap, ...(mobile ? s.searchWrapMobile : {}) }}>
      <Search size={mobile ? 16 : 13} color="var(--muted)" />
      <input
        ref={searchRef}
        value={filters.query}
        onChange={(e) => onChange({ ...filters, query: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            onChange({ ...filters, query: "" });
            e.currentTarget.blur();
          }
        }}
        placeholder="Search cards"
        aria-label="Search cards"
        style={s.search}
      />
    </div>
  );

  const groups = (
    <>
      <Group label="Priority" labelled={mobile}>
        {STATUS_OPTIONS.map((o) => (
          <Pill
            key={o.value}
            on={filters.statuses.includes(o.value)}
            color={o.color}
            onClick={() =>
              onChange({ ...filters, statuses: toggle(filters.statuses, o.value) })
            }
          >
            {o.label}
          </Pill>
        ))}
      </Group>

      <Group label="Stage" labelled={mobile}>
        {STAGE_OPTIONS.map((o) => (
          <Pill
            key={o.value}
            on={filters.stages.includes(o.value)}
            onClick={() =>
              onChange({ ...filters, stages: toggle(filters.stages, o.value) })
            }
          >
            {o.label}
          </Pill>
        ))}
      </Group>

      <Group label="Due date" labelled={mobile}>
        {DUE_OPTIONS.map((o) => (
          <Pill
            key={o.value}
            on={filters.due.includes(o.value)}
            onClick={() => onChange({ ...filters, due: toggle(filters.due, o.value) })}
          >
            {o.label}
          </Pill>
        ))}
      </Group>

      {tags.length > 0 && (
        <Group label="Tags" labelled={mobile}>
          {tags.map((t) => (
            <button
              key={t}
              style={{
                ...s.tagBtn,
                opacity: filters.tags.length === 0 || filters.tags.includes(t) ? 1 : 0.45,
              }}
              aria-pressed={filters.tags.includes(t)}
              onClick={() => onChange({ ...filters, tags: toggle(filters.tags, t) })}
            >
              <TagChip tag={t} />
            </button>
          ))}
        </Group>
      )}
    </>
  );

  const summary = active && (
    <div style={mobile ? s.summaryMobile : s.summary}>
      <span style={s.count} aria-live="polite">
        {matchCount} of {totalCount} cards
      </span>
      <button style={s.clear} onClick={() => onChange(EMPTY_FILTERS)}>
        <X size={11} /> Clear
      </button>
    </div>
  );

  if (mobile) {
    return (
      <div style={s.mobileWrap} role="search" aria-label="Filter cards">
        <div style={s.mobileRow}>
          {search}
          <button
            style={{
              ...s.filterToggle,
              borderColor: open || activeCount ? "var(--jade)" : "var(--border)",
              color: open || activeCount ? "var(--jade)" : "var(--muted)",
            }}
            aria-expanded={open}
            aria-controls="filter-panel"
            aria-label={activeCount ? `Filters, ${activeCount} active` : "Filters"}
            onClick={() => setOpen((o) => !o)}
          >
            <SlidersHorizontal size={16} />
            {activeCount > 0 && <span style={s.badge}>{activeCount}</span>}
          </button>
        </div>
        {open && (
          <div id="filter-panel" style={s.panel}>
            {groups}
          </div>
        )}
        {summary}
      </div>
    );
  }

  return (
    <div style={s.bar} role="search" aria-label="Filter cards">
      {search}
      {groups}
      {summary}
    </div>
  );
}

interface GroupProps {
  label: string;
  /** Show the label as visible text (mobile panel). Otherwise it is only the accessible name. */
  labelled: boolean;
  children: ReactNode;
}

function Group({ label, labelled, children }: GroupProps) {
  return (
    <div style={labelled ? s.groupLabelled : s.group} role="group" aria-label={label}>
      {labelled && <span style={s.groupLabel}>{label}</span>}
      <div style={s.groupItems}>{children}</div>
    </div>
  );
}

interface PillProps {
  on: boolean;
  color?: string;
  onClick: () => void;
  children: string;
}

function Pill({ on, color = "var(--jade)", onClick, children }: PillProps) {
  const mobile = useIsMobile();
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      style={{
        ...s.pill,
        ...(mobile ? { padding: "8px 14px", fontSize: 12 } : {}),
        borderColor: on ? color : "var(--border)",
        color: on ? color : "var(--muted)",
        background: on
          ? `color-mix(in srgb, ${color} 12%, transparent)`
          : "transparent",
      }}
    >
      {children}
    </button>
  );
}

const s: Record<string, CSSProperties> = {
  bar: { display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" },
  searchWrap: {
    display: "flex",
    alignItems: "center",
    gap: 7,
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "0 10px",
    minWidth: 200,
  },
  search: {
    background: "none",
    border: "none",
    outline: "none",
    color: "var(--text)",
    fontSize: 13,
    padding: "7px 0",
    width: "100%",
  },
  group: { display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" },
  groupItems: { display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center" },
  groupLabelled: { display: "flex", flexDirection: "column", gap: 6 },
  groupLabel: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    color: "var(--muted)",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  mobileWrap: { display: "flex", flexDirection: "column", gap: 10 },
  mobileRow: { display: "flex", gap: 8 },
  searchWrapMobile: { flex: 1, minWidth: 0, minHeight: 44 },
  filterToggle: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 44,
    flexShrink: 0,
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    cursor: "pointer",
  },
  badge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    padding: "0 5px",
    borderRadius: 9,
    background: "var(--jade)",
    color: "var(--on-jade)",
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    lineHeight: "18px",
    textAlign: "center",
  },
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    padding: 12,
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
  },
  summaryMobile: { display: "flex", alignItems: "center", justifyContent: "space-between" },
  pill: {
    padding: "3px 9px",
    borderRadius: 20,
    border: "1px solid",
    fontSize: 10,
    fontFamily: "'DM Mono', monospace",
    cursor: "pointer",
  },
  tagBtn: { background: "none", border: "none", padding: 0, cursor: "pointer" },
  summary: { display: "flex", alignItems: "center", gap: 10, marginLeft: "auto" },
  count: { fontFamily: "'DM Mono', monospace", fontSize: 10, color: "var(--muted)" },
  clear: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    background: "none",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--muted)",
    fontSize: 10,
    fontFamily: "'DM Mono', monospace",
    padding: "3px 8px",
    cursor: "pointer",
  },
};
