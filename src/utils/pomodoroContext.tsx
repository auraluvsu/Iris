import { useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { Ctx } from "../types.constants";
import { onReplaced } from "./storage";
import { alertPhaseEnd } from "./pomodoroAlerts";
import {
  breakSecsAfter,
  loadSessions,
  loadSettings,
  normalizeSettings,
  saveSessions,
  saveSettings,
  type PomodoroSettings,
  type Sessions,
} from "./pomodoroSettings";

export interface PomodoroContextType {
  cardId: string | null;
  cardTitle: string;
  phase: "work" | "break";
  remaining: number;
  running: boolean;
  sessions: Sessions;
  floating: boolean;
  settings: PomodoroSettings;
  /** Length in seconds of the current phase, for progress rings. */
  phaseTotal: number;
  updateSettings: (next: Partial<PomodoroSettings>) => void;
  start: (id: string, title: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  detach: () => void;
  attach: () => void;
  fmt: (secs: number) => string;
  WORK_SECS: number;
  BREAK_SECS: number;
}

export function PomodoroProvider({ children }: { children: ReactNode }) {
  const [cardId, setCardId] = useState<string | null>(null);
  const [cardTitle, setCardTitle] = useState("");
  const [phase, setPhase] = useState<"work" | "break">("work");
  const [settings, setSettings] = useState<PomodoroSettings>(loadSettings);
  const [remaining, setRemaining] = useState(() => loadSettings().workMins * 60);
  const [phaseTotal, setPhaseTotal] = useState(remaining);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState<Sessions>(loadSessions);
  const [floating, setFloating] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Source of truth for the timer. Refs are updated synchronously so a tick never
  // depends on state updaters (which React may run more than once under StrictMode).
  const cardIdRef = useRef<string | null>(null);
  const phaseRef = useRef<"work" | "break">("work");
  const remainingRef = useRef(remaining);
  const totalRef = useRef(remaining);
  const settingsRef = useRef(settings);
  const streakRef = useRef(0);
  const titleRef = useRef("");

  const workSecs = settings.workMins * 60;
  const breakSecs = settings.breakMins * 60;

  // Wall-clock time (ms) at which the current phase ends, or null while paused. The
  // countdown is derived from this, not from counting interval ticks, because browsers
  // throttle timers in background tabs and a computer can sleep.
  const endAtRef = useRef<number | null>(null);

  const tick = useCallback((): void => {
    const endAt = endAtRef.current;
    if (endAt === null) return;
    const now = Date.now();

    // Catch up on every phase that finished while ticks were not running.
    let endedPhase: "work" | "break" | null = null;
    let nextEnd = endAt;
    while (now >= nextEnd) {
      endedPhase = phaseRef.current;
      if (phaseRef.current === "work") {
        const id = cardIdRef.current;
        if (id) setSessions((s) => ({ ...s, [id]: (s[id] || 0) + 1 }));
        streakRef.current += 1;
        phaseRef.current = "break";
        totalRef.current = breakSecsAfter(streakRef.current, settingsRef.current);
      } else {
        phaseRef.current = "work";
        totalRef.current = settingsRef.current.workMins * 60;
      }
      nextEnd += totalRef.current * 1000;
    }
    // One alert for the latest transition, not one per missed phase.
    if (endedPhase) alertPhaseEnd(endedPhase, titleRef.current, settingsRef.current);

    endAtRef.current = nextEnd;
    remainingRef.current = Math.ceil((nextEnd - now) / 1000);
    setPhase(phaseRef.current);
    setRemaining(remainingRef.current);
    setPhaseTotal(totalRef.current);
  }, []);

  const applySettings = useCallback((next: PomodoroSettings): void => {
    settingsRef.current = next;
    setSettings(next);
    // A running phase keeps its length. Only an idle timer follows the new setting.
    if (!cardIdRef.current) {
      totalRef.current = next.workMins * 60;
      remainingRef.current = totalRef.current;
      setRemaining(totalRef.current);
      setPhaseTotal(totalRef.current);
    }
  }, []);

  useEffect(
    () =>
      onReplaced(() => {
        setSessions(loadSessions());
        applySettings(loadSettings());
      }),
    [applySettings],
  );

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    if (!running) {
      clearInterval(intervalRef.current ?? undefined);
      return;
    }
    intervalRef.current = setInterval(tick, 1000);
    // Refresh the moment the tab is visible again instead of waiting for the next tick.
    const onVisible = (): void => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(intervalRef.current ?? undefined);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [running, tick]);

  const start = (id: string, title: string): void => {
    cardIdRef.current = id;
    titleRef.current = title;
    phaseRef.current = "work";
    streakRef.current = 0;
    totalRef.current = settingsRef.current.workMins * 60;
    remainingRef.current = totalRef.current;
    endAtRef.current = Date.now() + totalRef.current * 1000;
    setCardId(id);
    setCardTitle(title);
    setPhase("work");
    setRemaining(totalRef.current);
    setPhaseTotal(totalRef.current);
    setRunning(true);
    setFloating(false);
  };

  const pause = (): void => {
    // Freeze what is left right now, so resuming continues from the same second.
    if (endAtRef.current !== null) {
      remainingRef.current = Math.max(1, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setRemaining(remainingRef.current);
    }
    endAtRef.current = null;
    setRunning(false);
  };
  const resume = (): void => {
    endAtRef.current = Date.now() + remainingRef.current * 1000;
    setRunning(true);
  };
  const stop = (): void => {
    cardIdRef.current = null;
    titleRef.current = "";
    phaseRef.current = "work";
    streakRef.current = 0;
    totalRef.current = settingsRef.current.workMins * 60;
    remainingRef.current = totalRef.current;
    endAtRef.current = null;
    setRunning(false);
    setCardId(null);
    setCardTitle("");
    setPhase("work");
    setRemaining(totalRef.current);
    setPhaseTotal(totalRef.current);
    setFloating(false);
  };
  const updateSettings = (patch: Partial<PomodoroSettings>): void => {
    const next = normalizeSettings({ ...settingsRef.current, ...patch });
    applySettings(next);
    saveSettings(next);
  };
  const detach = (): void => setFloating(true);
  const attach = (): void => setFloating(false);

  const fmt = (secs: number): string =>
    `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;

  const value: PomodoroContextType = {
    cardId,
    cardTitle,
    phase,
    remaining,
    running,
    sessions,
    floating,
    settings,
    phaseTotal,
    updateSettings,
    start,
    pause,
    resume,
    stop,
    detach,
    attach,
    fmt,
    WORK_SECS: workSecs,
    BREAK_SECS: breakSecs,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
