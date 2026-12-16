import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  breakSecsAfter,
  loadSessions,
  loadSettings,
  normalizeSettings,
  saveSessions,
  saveSettings,
} from "./pomodoroSettings";

describe("pomodoro settings", () => {
  it("uses defaults when nothing is stored", () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("clamps out-of-range values and ignores junk", () => {
    const s = normalizeSettings({ workMins: 9999, breakMins: -3, longBreakEvery: "x", sound: 1 });
    expect(s.workMins).toBe(180);
    expect(s.breakMins).toBe(1);
    expect(s.longBreakEvery).toBe(DEFAULT_SETTINGS.longBreakEvery);
    expect(s.sound).toBe(false);
  });

  it("round-trips saved settings", () => {
    saveSettings({ ...DEFAULT_SETTINGS, workMins: 50, sound: true });
    expect(loadSettings().workMins).toBe(50);
    expect(loadSettings().sound).toBe(true);
  });

  it("picks a long break every Nth session", () => {
    const s = { ...DEFAULT_SETTINGS, longBreakEvery: 4 };
    expect(breakSecsAfter(1, s)).toBe(5 * 60);
    expect(breakSecsAfter(3, s)).toBe(5 * 60);
    expect(breakSecsAfter(4, s)).toBe(15 * 60);
    expect(breakSecsAfter(8, s)).toBe(15 * 60);
  });

  it("never takes a long break when disabled", () => {
    expect(breakSecsAfter(4, { ...DEFAULT_SETTINGS, longBreakEvery: 0 })).toBe(5 * 60);
  });
});

describe("pomodoro sessions storage", () => {
  it("round-trips and drops invalid entries", () => {
    saveSessions({ a: 2 });
    expect(loadSessions()).toEqual({ a: 2 });
    localStorage.setItem("pomodoroSessions", JSON.stringify({ a: "x", b: 3, c: -1 }));
    expect(loadSessions()).toEqual({ b: 3 });
  });

  it("returns empty for non-object data", () => {
    localStorage.setItem("pomodoroSessions", "[1,2]");
    expect(loadSessions()).toEqual({});
  });
});
