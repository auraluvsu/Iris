import { useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { Ctx } from "../types.constants";
import { loadSessions, saveSessions, type Sessions } from "./pomodoroSettings";

const WORK_SECS = 25 * 60;
const BREAK_SECS = 5 * 60;

export interface PomodoroContextType {
  cardId: string | null;
  cardTitle: string;
  phase: "work" | "break";
  remaining: number;
  running: boolean;
  sessions: Sessions;
  floating: boolean;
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
  const [remaining, setRemaining] = useState(WORK_SECS);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState<Sessions>(loadSessions);
  const [floating, setFloating] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Source of truth for the timer. Refs are updated synchronously so a tick never
  // depends on state updaters (which React may run more than once under StrictMode).
  const cardIdRef = useRef<string | null>(null);
  const phaseRef = useRef<"work" | "break">("work");
  const remainingRef = useRef(WORK_SECS);

  const tick = useCallback((): void => {
    if (remainingRef.current > 1) {
      remainingRef.current -= 1;
    } else if (phaseRef.current === "work") {
      const id = cardIdRef.current;
      if (id) setSessions((s) => ({ ...s, [id]: (s[id] || 0) + 1 }));
      phaseRef.current = "break";
      remainingRef.current = BREAK_SECS;
    } else {
      phaseRef.current = "work";
      remainingRef.current = WORK_SECS;
    }
    setPhase(phaseRef.current);
    setRemaining(remainingRef.current);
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
    phaseRef.current = "work";
    remainingRef.current = WORK_SECS;
    setCardId(id);
    setCardTitle(title);
    setPhase("work");
    setRemaining(WORK_SECS);
    setRunning(true);
    setFloating(false);
  };

  const pause = (): void => setRunning(false);
  const resume = (): void => setRunning(true);
  const stop = (): void => {
    cardIdRef.current = null;
    phaseRef.current = "work";
    remainingRef.current = WORK_SECS;
    setRunning(false);
    setCardId(null);
    setCardTitle("");
    setPhase("work");
    setRemaining(WORK_SECS);
    setFloating(false);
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
    start,
    pause,
    resume,
    stop,
    detach,
    attach,
    fmt,
    WORK_SECS,
    BREAK_SECS,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
