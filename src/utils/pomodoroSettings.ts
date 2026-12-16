import { load, save } from "./storage";

export interface PomodoroSettings {
  workMins: number;
  breakMins: number;
  longBreakMins: number;
  /** Take a long break after this many work sessions in a row. 0 disables long breaks. */
  longBreakEvery: number;
  sound: boolean;
  notify: boolean;
}

export const DEFAULT_SETTINGS: PomodoroSettings = {
  workMins: 25,
  breakMins: 5,
  longBreakMins: 15,
  longBreakEvery: 4,
  sound: false,
  notify: false,
};

const SETTINGS_KEY = "pomodoroSettings";
const SESSIONS_KEY = "pomodoroSessions";

export type Sessions = Record<string, number>;

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? Math.round(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Coerces unknown input into valid settings, filling gaps from the defaults. */
export function normalizeSettings(input: unknown): PomodoroSettings {
  const o = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    workMins: clampInt(o.workMins, 1, 180, d.workMins),
    breakMins: clampInt(o.breakMins, 1, 60, d.breakMins),
    longBreakMins: clampInt(o.longBreakMins, 1, 120, d.longBreakMins),
    longBreakEvery: clampInt(o.longBreakEvery, 0, 12, d.longBreakEvery),
    sound: typeof o.sound === "boolean" ? o.sound : d.sound,
    notify: typeof o.notify === "boolean" ? o.notify : d.notify,
  };
}

export function loadSettings(): PomodoroSettings {
  return normalizeSettings(load<unknown>(SETTINGS_KEY, {}));
}

export function saveSettings(settings: PomodoroSettings): void {
  save(SETTINGS_KEY, settings);
}

export function loadSessions(): Sessions {
  const raw = load<unknown>(SESSIONS_KEY, {});
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {};
  const out: Sessions = {};
  for (const [id, n] of Object.entries(raw)) {
    if (typeof n === "number" && n > 0) out[id] = Math.floor(n);
  }
  return out;
}

export function saveSessions(sessions: Sessions): void {
  save(SESSIONS_KEY, sessions);
}

/** Seconds for the break that follows the given number of consecutive work sessions. */
export function breakSecsAfter(streak: number, s: PomodoroSettings): number {
  const long = s.longBreakEvery > 0 && streak > 0 && streak % s.longBreakEvery === 0;
  return (long ? s.longBreakMins : s.breakMins) * 60;
}
