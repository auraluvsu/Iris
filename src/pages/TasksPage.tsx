import { useState, useMemo, useRef, useEffect, CSSProperties, RefObject } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  useDroppable,
  DragStartEvent,
  DragEndEvent,
  DraggableAttributes,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  Trash2,
  Link,
  Layers,
  Palette,
  Archive,
  Repeat,
  MoreHorizontal,
  ArrowRight,
} from "lucide-react";
import CardModal from "../components/CardModal";
import BackdropPicker from "../components/BackdropPicker";
import BackdropLayers from "../components/BackdropLayers";
import { BACKDROPS } from "../types.constants";
import ArchiveDrawer from "../components/ArchiveDrawer";
import { getDueState, formatDue } from "../utils/dueDate";
import { load, save, isCardArray, onReplaced } from "../utils/storage";
import { insertAt } from "../utils/list";
import { moveToStage } from "../utils/recurrence";
import { upsertCard } from "../utils/cardOps";
import { collectTags } from "../utils/tags";
import { isOverlayOpen, keyInfo, shortcutAction } from "../utils/shortcuts";
import TagChip from "../components/TagChip";
import UndoToast from "../components/UndoToast";
import FilterBar from "../components/FilterBar";
import ActionSheet, { type SheetAction } from "../components/ActionSheet";
import { useIsMobile } from "../utils/useMediaQuery";
import { EMPTY_FILTERS, filterCards, type CardFilters } from "../utils/filterCards";
import type { Card, CardStage } from "../types";
import { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";

interface ModalState {
  card?: Partial<Card>;
}

interface UndoState {
  id: number;
  message: string;
  undo: () => void;
}

interface PrevStageRef {
  [cardId: string]: string;
}

interface StatusMeta {
  label: string;
  color: string;
  bg: string;
}

interface StageMeta {
  label: string;
  /** Shorter label for the phone stage tabs. */
  short: string;
  accent: string;
}

const STATUS_META: Record<string, StatusMeta> = {
  urgent: { label: "Urgent", color: "var(--urgent)", bg: "var(--urgent-bg)" },
  pressing: {
    label: "Pressing",
    color: "var(--pressing)",
    bg: "var(--pressing-bg)",
  },
  lenient: {
    label: "Lenient",
    color: "var(--lenient)",
    bg: "var(--lenient-bg)",
  },
};

const STAGE_META: Record<string, StageMeta> = {
  todo: { label: "Yet to Start", short: "To start", accent: "var(--faint)" },
  inprogress: { label: "Working On", short: "Working", accent: "var(--jade)" },
  done: { label: "Done", short: "Done", accent: "var(--jade-dark)" },
};

const STAGES = ["todo", "inprogress", "done"] as const;

interface TasksPageProps {
  /** Lets the app-level "s" shortcut focus the search box. */
  searchRef?: RefObject<HTMLInputElement | null>;
}

export default function TasksPage({ searchRef }: TasksPageProps) {
  const [cards, setCards] = useState<Card[]>(() => load("cards", [], isCardArray));
  const [archived, setArchived] = useState<Card[]>(() => load("archived", [], isCardArray));
  const [modal, setModal] = useState<ModalState | null>(null);
  const [backdropId, setBackdropId] = useState(() => load("backdropId", "default"));
  const [showBdrop, setShowBdrop] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [doneFlash, setDoneFlash] = useState<string | null>(null);
  const mobile = useIsMobile();
  const [mobileStage, setMobileStage] = useState<CardStage>("todo");
  const [sheetCard, setSheetCard] = useState<Card | null>(null);
  const [filters, setFilters] = useState<CardFilters>(EMPTY_FILTERS);
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const undoSeq = useRef(0); // unique key per toast, so a repeat action restarts the timer
  const prevStageRef = useRef<PrevStageRef>({});
  // Undo runs later, so it reads the latest lists through refs instead of a stale closure.
  const cardsRef = useRef(cards);
  const archivedRef = useRef(archived);
  useEffect(() => {
    cardsRef.current = cards;
    archivedRef.current = archived;
  }, [cards, archived]);

  useEffect(
    () =>
      onReplaced(() => {
        setCards(load("cards", [], isCardArray));
        setArchived(load("archived", [], isCardArray));
      }),
    [],
  );

  const persist = (updated: Card[]): void => {
    setCards(updated);
    save("cards", updated);
  };
  const persistAr = (updated: Card[]): void => {
    setArchived(updated);
    save("archived", updated);
  };
  const persistBd = (id: string): void => {
    setBackdropId(id);
    save("backdropId", id);
  };

  const saveCard = (card: Card): void => {
    persist(upsertCard(cards, card));
  };

  const deleteCard = (id: string): void => {
    const index = cards.findIndex((c) => c.id === id);
    const card = cards[index];
    if (!card) return;
    persist(cards.filter((c) => c.id !== id));
    setUndoState({
      id: ++undoSeq.current,
      message: `Deleted "${card.title}"`,
      undo: () => persist(insertAt(cardsRef.current, card, index)),
    });
  };

  const archiveCard = (id: string): void => {
    const index = cards.findIndex((c) => c.id === id);
    const card = cards[index];
    if (!card) return;
    persistAr([{ ...card, archivedAt: new Date().toISOString() }, ...archived]);
    persist(cards.filter((c) => c.id !== id));
    setUndoState({
      id: ++undoSeq.current,
      message: `Archived "${card.title}"`,
      undo: () => {
        persistAr(archivedRef.current.filter((c) => c.id !== id));
        persist(insertAt(cardsRef.current, card, index));
      },
    });
  };

  const restoreCard = (id: string): void => {
    const card = archived.find((c) => c.id === id);
    if (!card) return;
    persist([...cards, { ...card, archivedAt: undefined }]);
    persistAr(archived.filter((c) => c.id !== id));
  };

  const deleteArchived = (id: string): void => persistAr(archived.filter((c) => c.id !== id));

  const backdrop = BACKDROPS.find((b) => b.id === backdropId) || BACKDROPS[0];

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (modal !== null || showBdrop || showArchive || isOverlayOpen()) return;
      if (shortcutAction(keyInfo(e)) === "new-card") {
        e.preventDefault();
        setModal({});
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [modal, showBdrop, showArchive]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    // On touch, a short press starts a drag so a normal swipe still scrolls the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    // Space picks up and drops a card, arrows move it, Escape cancels.
    // Enter is left free so it can open the card for editing.
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] },
    }),
  );

  const visibleCards = useMemo(() => filterCards(cards, filters), [cards, filters]);
  const allTags = useMemo(() => collectTags(cards), [cards]);

  const cardsByStage = useMemo(() => {
    const m: Record<string, Card[]> = {};
    STAGES.forEach((s) => {
      m[s] = visibleCards.filter((c) => c.stage === s);
    });
    return m;
  }, [visibleCards]);

  const handleDragStart = ({ active }: DragStartEvent): void => {
    const card = cards.find((c) => c.id === active.id);
    setActiveCard(card || null);
    if (card) prevStageRef.current[card.id] = card.stage;
  };

  const handleDragEnd = ({ active, over }: DragEndEvent): void => {
    setActiveCard(null);
    if (!over) return;
    const activeId = active.id as string;
    const overId = over.id as string;
    if (activeId === overId) return;

    const card = cards.find((c) => c.id === activeId);
    if (!card) return;

    const targetStage: string = STAGES.includes(overId as CardStage)
      ? overId
      : (cards.find((c) => c.id === overId)?.stage ?? card.stage);

    let updated = moveToStage(cards, activeId, targetStage as CardStage);

    if (!STAGES.includes(overId as CardStage)) {
      const stageCards = updated.filter((c) => c.stage === targetStage);
      const otherCards = updated.filter((c) => c.stage !== targetStage);
      const fromIdx = stageCards.findIndex((c) => c.id === activeId);
      const toIdx = stageCards.findIndex((c) => c.id === overId);
      if (fromIdx !== -1 && toIdx !== -1) {
        const reordered = arrayMove(stageCards, fromIdx, toIdx);
        updated = [...otherCards, ...reordered];
      }
    }

    persist(updated);

    if (targetStage === "done" && prevStageRef.current[activeId] !== "done") {
      setDoneFlash(activeId);
      setTimeout(() => setDoneFlash(null), 800);
    }
  };

  const sheetActions = (card: Card): SheetAction[] => [
    ...STAGES.filter((st) => st !== card.stage).map((st): SheetAction => ({
      id: `move:${st}`,
      label: `Move to ${STAGE_META[st].label}`,
      icon: <ArrowRight size={18} />,
    })),
    { id: "archive", label: "Archive", icon: <Archive size={18} /> },
    { id: "delete", label: "Delete", icon: <Trash2 size={18} />, danger: true },
  ];

  const handleSheetSelect = (id: string): void => {
    if (!sheetCard) return;
    if (id.startsWith("move:")) {
      persist(moveToStage(cards, sheetCard.id, id.slice(5) as CardStage));
    } else if (id === "archive") archiveCard(sheetCard.id);
    else if (id === "delete") deleteCard(sheetCard.id);
  };

  return (
    <div
      style={{
        ...s.page,
        ...(mobile ? s.pageMobile : {}),
      }}
    >
      <BackdropLayers backdrop={backdrop} />
      <style>{`
        @keyframes doneFlash {
          0%   { box-shadow: 0 0 0 0   rgba(61,170,122,0);    background: var(--elevated); }
          25%  { box-shadow: 0 0 0 6px rgba(61,170,122,0.35); background: rgba(61,170,122,0.18); }
          70%  { box-shadow: 0 0 0 10px rgba(61,170,122,0); }
          100% { box-shadow: 0 0 0 0   rgba(61,170,122,0);    background: var(--elevated); }
        }
        @keyframes drawerIn {
          from { transform: translateX(100%); opacity: 0.6; }
          to   { transform: translateX(0);    opacity: 1;   }
        }
        .done-flash  { animation: doneFlash 0.75s ease forwards; }
        .drawer-enter { animation: drawerIn 0.28s cubic-bezier(0.22,1,0.36,1) forwards; }
      `}</style>

      <div style={s.topRow}>
        <div style={s.titleArea}>
          <h1 style={s.pageTitle}>Cards</h1>
          <span style={s.count}>{cards.filter((c) => c.stage !== "done").length} active</span>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            style={mobile ? { ...s.iconBarBtn, ...s.iconBarBtnMobile } : s.iconBarBtn}
            onClick={() => setShowArchive(true)}
            aria-label={mobile ? "Archive" : undefined}
          >
            <Archive size={mobile ? 18 : 14} />
            {!mobile && "Archive"}
            {archived.length > 0 && <span style={s.archiveBadge}>{archived.length}</span>}
          </button>
          <button
            style={mobile ? { ...s.iconBarBtn, ...s.iconBarBtnMobile } : s.iconBarBtn}
            onClick={() => setShowBdrop(true)}
            aria-label={mobile ? "Backdrop" : undefined}
          >
            <Palette size={mobile ? 18 : 14} />
            {!mobile && " Backdrop"}
          </button>
          {!mobile && (
            <button style={s.addBtn} onClick={() => setModal({})}>
              <Plus size={14} /> New card
            </button>
          )}
        </div>
      </div>

      <FilterBar
        filters={filters}
        onChange={setFilters}
        tags={allTags}
        matchCount={visibleCards.length}
        totalCount={cards.length}
        searchRef={searchRef}
      />

      {!mobile && (
        <div style={s.legend}>
          {Object.entries(STATUS_META).map(([k, v]) => (
            <div key={k} style={s.legendItem}>
              <span style={{ ...s.legendDot, background: v.color }} />
              <span style={s.legendLabel}>{v.label}</span>
            </div>
          ))}

          <div style={s.legendDivider} />

          {Object.entries(STAGE_META).map(([k, v]) => (
            <div key={k} style={s.legendItem}>
              <span style={{ ...s.legendBar, background: v.accent }} />
              <span style={s.legendLabel}>{v.label}</span>
            </div>
          ))}

          <div style={s.legendDivider} />

          <div style={s.legendItem}>
            <span style={{ ...s.legendDot, background: "var(--urgent)" }} />
            <span style={s.legendLabel}>Due today / overdue</span>
          </div>
          <div style={s.legendItem}>
            <span style={{ ...s.legendDot, background: "var(--pressing)" }} />
            <span style={s.legendLabel}>Due within 5 days</span>
          </div>
          <div style={s.legendItem}>
            <span style={{ ...s.legendDot, background: "var(--lenient)" }} />
            <span style={s.legendLabel}>Due later</span>
          </div>

          <div
            style={{
              marginLeft: "auto",
              fontFamily: "'DM Mono', monospace",
              fontSize: 10,
              color: "var(--faint)",
            }}
          >
            press / to quick-add · ? for shortcuts
          </div>
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Press Space to pick up this card, the arrow keys to move it between cards and columns, and Space again to drop it. Press Escape to cancel. Press Enter to edit the card.",
          },
        }}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        {mobile && (
          <div role="tablist" aria-label="Stage" style={s.stageTabs}>
            {STAGES.map((stage) => {
              const on = mobileStage === stage;
              return (
                <button
                  key={stage}
                  role="tab"
                  id={`stage-tab-${stage}`}
                  aria-selected={on}
                  aria-controls="stage-panel"
                  onClick={() => setMobileStage(stage)}
                  style={{
                    ...s.stageTab,
                    color: on ? "var(--jade)" : "var(--muted)",
                    borderBottomColor: on ? "var(--jade)" : "transparent",
                  }}
                >
                  {STAGE_META[stage].short}
                  <span style={s.stageTabCount}>{(cardsByStage[stage] || []).length}</span>
                </button>
              );
            })}
          </div>
        )}
        <div
          style={mobile ? s.boardMobile : s.board}
          {...(mobile
            ? { role: "tabpanel", id: "stage-panel", "aria-labelledby": `stage-tab-${mobileStage}` }
            : {})}
        >
          {(mobile ? [mobileStage] : STAGES).map((stage) => (
            <Column
              key={stage}
              stage={stage}
              cards={cardsByStage[stage] || []}
              doneFlash={doneFlash}
              hideHeader={mobile}
              onAdd={() => setModal({ card: { stage } })}
              onEdit={(card) => setModal({ card })}
              onDelete={deleteCard}
              onArchive={archiveCard}
              onMenu={setSheetCard}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {activeCard && <CardChip card={activeCard} overlay />}
        </DragOverlay>
      </DndContext>

      {modal !== null && (
        <CardModal
          card={modal.card}
          onSave={saveCard}
          onClose={() => setModal(null)}
          onArchive={archiveCard}
          tagSuggestions={allTags}
        />
      )}
      {mobile && modal === null && (
        <button
          style={s.fab}
          onClick={() => setModal({ card: { stage: mobileStage } })}
          aria-label="New card"
        >
          <Plus size={24} />
        </button>
      )}
      {sheetCard && (
        <ActionSheet
          title={sheetCard.title}
          actions={sheetActions(sheetCard)}
          onSelect={handleSheetSelect}
          onClose={() => setSheetCard(null)}
        />
      )}
      {undoState && (
        <UndoToast
          key={undoState.id}
          message={undoState.message}
          onUndo={undoState.undo}
          onDismiss={() => setUndoState(null)}
        />
      )}
      {showBdrop && (
        <BackdropPicker
          current={backdropId}
          onChange={persistBd}
          onClose={() => setShowBdrop(false)}
        />
      )}
      {showArchive && (
        <ArchiveDrawer
          archived={archived}
          onRestore={restoreCard}
          onDelete={deleteArchived}
          onClose={() => setShowArchive(false)}
        />
      )}
    </div>
  );
}

interface ColumnProps {
  stage: string;
  cards: Card[];
  doneFlash: string | null;
  onAdd: () => void;
  onEdit: (card: Card) => void;
  onDelete: (id: string) => void;
  onArchive: (id: string) => void;
  onMenu: (card: Card) => void;
  /** Phones show the stage in tabs, so the column title is redundant. */
  hideHeader?: boolean;
}

function Column({
  stage,
  cards,
  doneFlash,
  hideHeader,
  onAdd,
  onEdit,
  onDelete,
  onArchive,
  onMenu,
}: ColumnProps) {
  const meta = STAGE_META[stage];
  const { setNodeRef, isOver } = useDroppable({ id: stage });

  return (
    <div
      style={{
        ...s.column,
        outline: isOver ? "1px solid var(--jade)" : "1px solid transparent",
        transition: "outline 0.1s",
      }}
    >
      {!hideHeader && (
        <div style={{ ...s.colHeader, borderTopColor: meta.accent }}>
          <span style={s.colTitle}>{meta.label}</span>
          <span style={s.colCount}>{cards.length}</span>
        </div>
      )}
      <SortableContext items={cards.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} style={s.cardList}>
          {cards.map((card) => (
            <SortableCard
              key={card.id}
              card={card}
              flashing={doneFlash === card.id}
              onEdit={onEdit}
              onDelete={onDelete}
              onArchive={onArchive}
              onMenu={onMenu}
            />
          ))}
          <button style={s.inlineAdd} onClick={onAdd}>
            <Plus size={12} /> Add card
          </button>
        </div>
      </SortableContext>
    </div>
  );
}

interface SortableCardProps {
  card: Card;
  flashing: boolean;
  onEdit: (card: Card) => void;
  onDelete: (id: string) => void;
  onArchive: (id: string) => void;
  onMenu: (card: Card) => void;
}

function SortableCard({ card, flashing, onEdit, onDelete, onArchive, onMenu }: SortableCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
  });
  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.3 : 1,
      }}
    >
      <CardChip
        card={card}
        flashing={flashing}
        onEdit={onEdit}
        onDelete={onDelete}
        onArchive={onArchive}
        onMenu={onMenu}
        dragListeners={listeners}
        dragAttributes={attributes}
      />
    </div>
  );
}

interface CardChipProps {
  card: Card;
  flashing?: boolean;
  onEdit?: (card: Card) => void;
  onDelete?: (id: string) => void;
  onArchive?: (id: string) => void;
  onMenu?: (card: Card) => void;
  dragListeners?: SyntheticListenerMap;
  dragAttributes?: DraggableAttributes;
  overlay?: boolean;
}

function CardChip({
  card,
  flashing,
  onEdit,
  onDelete,
  onArchive,
  onMenu,
  dragListeners,
  dragAttributes,
  overlay,
}: CardChipProps) {
  const mobile = useIsMobile();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const pointerDown = useRef<{ x: number; y: number; at: number } | null>(null);

  const sm = STATUS_META[card.status] || STATUS_META.lenient;
  const doneSubcards = (card.subcards || []).filter((s) => s.done).length;
  const totalSubcards = (card.subcards || []).length;
  const due = getDueState(card.dueDate);

  const handlePointerDown = (e: React.PointerEvent): void => {
    pointerDown.current = { x: e.clientX, y: e.clientY, at: Date.now() };
  };
  const handlePointerUp = (e: React.PointerEvent): void => {
    if (!onEdit || overlay) return;
    const dx = Math.abs(e.clientX - (pointerDown.current?.x ?? e.clientX));
    const dy = Math.abs(e.clientY - (pointerDown.current?.y ?? e.clientY));
    // A long press that did not move is a drag that was dropped in place, not a tap.
    const heldMs = Date.now() - (pointerDown.current?.at ?? Date.now());
    if (dx < 5 && dy < 5 && heldMs < 500) onEdit(card);
  };

  // dnd-kit starts mouse drags on mousedown and touch drags on touchstart. Inner buttons
  // must stop both, or pressing them would start a drag.
  const stopDrag = {
    onPointerDown: (e: React.SyntheticEvent): void => e.stopPropagation(),
    onPointerUp: (e: React.SyntheticEvent): void => e.stopPropagation(),
    onMouseDown: (e: React.SyntheticEvent): void => e.stopPropagation(),
    onTouchStart: (e: React.SyntheticEvent): void => e.stopPropagation(),
  };

  return (
    <div
      className={flashing ? "done-flash" : ""}
      style={{
        ...s.card,
        borderLeftColor: sm.color,
        boxShadow: overlay
          ? "0 10px 28px rgba(0,0,0,0.55)"
          : hovered
            ? "0 2px 10px rgba(0,0,0,0.28)"
            : "none",
        cursor: overlay ? "grabbing" : "grab",
        userSelect: "none",
        WebkitTouchCallout: "none",
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
      {...dragListeners}
      {...dragAttributes}
      onKeyDown={(e) => {
        dragListeners?.onKeyDown?.(e);
        // Only the card itself, not the buttons inside it.
        if (e.key === "Enter" && e.target === e.currentTarget && !overlay) {
          e.preventDefault();
          onEdit?.(card);
        }
      }}
    >
      <div style={s.cardTop}>
        <span style={{ ...s.badge, background: sm.bg, color: sm.color }}>{sm.label}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {due.state !== "none" && (
            <span
              title={`${formatDue(card.dueDate)} · ${due.label}`}
              style={{ ...s.dueDot, background: due.color }}
            />
          )}
          {mobile && !overlay && onMenu && (
            <button
              aria-label={`Actions for ${card.title}`}
              style={s.menuBtn}
              {...stopDrag}
              onClick={(e) => {
                e.stopPropagation();
                onMenu(card);
              }}
            >
              <MoreHorizontal size={20} />
            </button>
          )}
          {!mobile && (hovered || focused) && !overlay && (
            <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <button
                title="Delete"
                aria-label={`Delete ${card.title}`}
                style={{ ...s.iconBtn, color: "var(--urgent)", padding: 5 }}
                {...stopDrag}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete?.(card.id);
                }}
              >
                <Trash2 size={14} />
              </button>
              <button
                title="Archive"
                aria-label={`Archive ${card.title}`}
                style={{ ...s.iconBtn, color: "var(--jade)", padding: 5 }}
                {...stopDrag}
                onClick={(e) => {
                  e.stopPropagation();
                  onArchive?.(card.id);
                }}
              >
                <Archive size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      <p style={s.cardTitle}>{card.title}</p>
      {card.desc && <p style={s.cardDesc}>{card.desc}</p>}

      {(card.tags || []).length > 0 && (
        <div style={{ ...s.metaRow, flexWrap: "wrap" }}>
          {(card.tags || []).map((t) => (
            <TagChip key={t} tag={t} />
          ))}
        </div>
      )}

      {card.repeat && (
        <div style={s.metaRow}>
          <Repeat size={10} color="var(--muted)" />
          <span style={s.metaText}>{card.repeat}</span>
        </div>
      )}

      {due.state !== "none" && (
        <div style={s.metaRow}>
          <span style={{ ...s.metaText, color: due.color }}>{formatDue(card.dueDate)}</span>
          <span style={{ ...s.metaText, color: "var(--faint)" }}>·</span>
          <span style={{ ...s.metaText, color: due.color }}>{due.label}</span>
        </div>
      )}

      {totalSubcards > 0 && (
        <div style={s.metaRow}>
          <Layers size={10} color="var(--muted)" />
          <span style={s.metaText}>
            {doneSubcards}/{totalSubcards}
          </span>
          <div style={s.progressTrack}>
            <div
              style={{
                ...s.progressFill,
                width: `${(doneSubcards / totalSubcards) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {(card.links || []).length > 0 && (
        <div style={s.metaRow}>
          <Link size={10} color="var(--muted)" />
          <span style={s.metaText}>
            {card.links.length} link{card.links.length !== 1 ? "s" : ""}
          </span>
        </div>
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
    backgroundAttachment: "fixed",
  },
  topRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  titleArea: { display: "flex", alignItems: "baseline", gap: 12 },
  pageTitle: { fontSize: 20, fontWeight: 600, color: "var(--text)" },
  count: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 12,
    color: "var(--muted)",
  },
  addBtn: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: "var(--jade)",
    color: "var(--on-jade)",
    border: "none",
    borderRadius: "var(--radius)",
    padding: "8px 14px",
    fontSize: 13,
    fontWeight: 600,
    fontFamily: "'DM Mono', monospace",
    cursor: "pointer",
  },
  iconBarBtn: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: "var(--surface)",
    color: "var(--muted)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "7px 12px",
    fontSize: 12,
    fontFamily: "'DM Mono', monospace",
    cursor: "pointer",
    position: "relative",
  },
  archiveBadge: {
    background: "var(--jade)",
    color: "var(--on-jade)",
    borderRadius: 10,
    padding: "1px 6px",
    fontSize: 10,
    fontWeight: 700,
  },
  legend: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "9px 16px",
  },
  legendItem: { display: "flex", alignItems: "center", gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: "50%", flexShrink: 0 },
  legendBar: { width: 12, height: 3, borderRadius: 2, flexShrink: 0 },
  legendLabel: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    color: "var(--muted)",
  },
  legendDivider: {
    width: 1,
    height: 14,
    background: "var(--border)",
    margin: "0 2px",
  },
  pageMobile: {
    padding: "12px 12px calc(88px + env(safe-area-inset-bottom, 0px))",
    gap: 12,
  },
  iconBarBtnMobile: { width: 44, height: 44, padding: 0, justifyContent: "center" },
  // minHeight: when the filter panel is open the page scrolls rather than crushing the list.
  boardMobile: { display: "flex", flexDirection: "column", flex: 1, minHeight: 280 },
  stageTabs: { display: "flex", borderBottom: "1px solid var(--border)" },
  stageTab: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    background: "none",
    border: "none",
    borderBottom: "2px solid transparent",
    marginBottom: -1,
    fontFamily: "'DM Mono', monospace",
    fontSize: 12,
    letterSpacing: "0.03em",
    cursor: "pointer",
  },
  stageTabCount: {
    minWidth: 20,
    padding: "1px 6px",
    borderRadius: 10,
    background: "var(--elevated)",
    color: "var(--muted)",
    fontSize: 10,
  },
  menuBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: 36,
    height: 36,
    margin: "-6px -8px -6px 0",
    background: "none",
    border: "none",
    borderRadius: "var(--radius)",
    color: "var(--muted)",
    cursor: "pointer",
  },
  fab: {
    position: "fixed",
    right: 16,
    bottom: "calc(72px + env(safe-area-inset-bottom, 0px))",
    width: 56,
    height: 56,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "var(--jade)",
    color: "var(--on-jade)",
    border: "none",
    borderRadius: "50%",
    boxShadow: "0 6px 18px rgba(0,0,0,0.4)",
    zIndex: 30,
    cursor: "pointer",
  },
  board: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 16,
    flex: 1,
    minHeight: 0,
  },
  column: {
    background: "color-mix(in srgb, var(--surface) 72%, transparent)",
    backdropFilter: "blur(24px)",
    WebkitBackdropFilter: "blur(24px)",
    borderRadius: "var(--radius-lg)",
    border: "1px solid var(--border)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  },
  colHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "13px 16px",
    borderTop: "2px solid",
    borderBottom: "1px solid var(--border)",
  },
  colTitle: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    color: "var(--text)",
    letterSpacing: "0.07em",
    textTransform: "uppercase",
  },
  colCount: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 11,
    color: "var(--muted)",
  },
  cardList: {
    padding: 10,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    overflowY: "auto",
    flex: 1,
    minHeight: 60,
  },
  card: {
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderLeft: "3px solid",
    borderRadius: "var(--radius)",
    padding: "10px 12px",
    display: "flex",
    flexDirection: "column",
    gap: 5,
    transition: "box-shadow 0.15s",
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 20,
  },
  badge: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    padding: "2px 7px",
    borderRadius: 10,
  },
  dueDot: {
    width: 9,
    height: 9,
    borderRadius: "50%",
    flexShrink: 0,
    boxShadow: "0 0 4px currentColor",
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: 500,
    color: "var(--text)",
    lineHeight: 1.4,
  },
  cardDesc: { fontSize: 12, color: "var(--muted)", lineHeight: 1.4 },
  iconBtn: {
    background: "none",
    border: "none",
    color: "var(--muted)",
    display: "flex",
    alignItems: "center",
    padding: 3,
    borderRadius: 3,
    cursor: "pointer",
  },
  metaRow: { display: "flex", alignItems: "center", gap: 5 },
  metaText: { fontFamily: "'DM Mono', monospace", fontSize: 10 },
  progressTrack: {
    flex: 1,
    height: 3,
    background: "var(--border)",
    borderRadius: 2,
    overflow: "hidden",
    maxWidth: 56,
  },
  progressFill: {
    height: "100%",
    background: "var(--jade)",
    borderRadius: 2,
    transition: "width 0.2s",
  },
  inlineAdd: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    background: "none",
    border: "1px dashed var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--jade-text)",
    padding: "7px",
    fontSize: 14,
    fontFamily: "'DM Mono', monospace",
    width: "100%",
    cursor: "pointer",
  },
};
