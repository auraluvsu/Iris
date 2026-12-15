import { useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { Ctx } from "../types.constants";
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

  const tick = useCallback((): void => {
    if (remainingRef.current > 1) {
      remainingRef.current -= 1;
    } else if (phaseRef.current === "work") {
      alertPhaseEnd("work", titleRef.current, settingsRef.current);
      const id = cardIdRef.current;
      if (id) setSessions((s) => ({ ...s, [id]: (s[id] || 0) + 1 }));
      streakRef.current += 1;
      phaseRef.current = "break";
      totalRef.current = breakSecsAfter(streakRef.current, settingsRef.current);
      remainingRef.current = totalRef.current;
    } else {
      alertPhaseEnd("break", titleRef.current, settingsRef.current);
      phaseRef.current = "work";
      totalRef.current = settingsRef.current.workMins * 60;
      remainingRef.current = totalRef.current;
    }
    setPhase(phaseRef.current);
    setRemaining(remainingRef.current);
    setPhaseTotal(totalRef.current);
  }, []);

  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(tick, 1000);
    } else {
      clearInterval(intervalRef.current ?? undefined);
    }
    return () => clearInterval(intervalRef.current ?? undefined);
  }, [running, tick]);

  const start = (id: string, title: string): void => {
    cardIdRef.current = id;
    titleRef.current = title;
    phaseRef.current = "work";
    streakRef.current = 0;
    totalRef.current = settingsRef.current.workMins * 60;
    remainingRef.current = totalRef.current;
    setCardId(id);
    setCardTitle(title);
    setPhase("work");
    setRemaining(totalRef.current);
    setPhaseTotal(totalRef.current);
    setRunning(true);
    setFloating(false);
  };

  const pause = (): void => setRunning(false);
  const resume = (): void => setRunning(true);
  const stop = (): void => {
    cardIdRef.current = null;
    titleRef.current = "";
    phaseRef.current = "work";
    streakRef.current = 0;
    totalRef.current = settingsRef.current.workMins * 60;
    remainingRef.current = totalRef.current;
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
    settingsRef.current = next;
    setSettings(next);
    saveSettings(next);
    // A running phase keeps its length. Only an idle timer follows the new setting.
    if (!cardIdRef.current) {
      totalRef.current = next.workMins * 60;
      remainingRef.current = totalRef.current;
      setRemaining(totalRef.current);
      setPhaseTotal(totalRef.current);
    }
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
