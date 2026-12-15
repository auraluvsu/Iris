import { StrictMode, ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PomodoroProvider } from "./pomodoroContext";
import { alertPhaseEnd } from "./pomodoroAlerts";
import { usePomodoro } from "../types.constants";

vi.mock("./pomodoroAlerts", () => ({ alertPhaseEnd: vi.fn() }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <StrictMode>
    <PomodoroProvider>{children}</PomodoroProvider>
  </StrictMode>
);

describe("PomodoroProvider", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts exactly one session after a 25 minute work phase (StrictMode)", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.start("card-1", "Card"));
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });
    expect(result.current.sessions["card-1"]).toBe(1);
    expect(result.current.phase).toBe("break");
    expect(result.current.remaining).toBe(5 * 60);
  });

  it("returns to work after the break without adding a session", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.start("card-1", "Card"));
    act(() => {
      vi.advanceTimersByTime(30 * 60 * 1000);
    });
    expect(result.current.sessions["card-1"]).toBe(1);
    expect(result.current.phase).toBe("work");
    expect(result.current.remaining).toBe(25 * 60);
  });
});

describe("PomodoroProvider timekeeping", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("follows the clock when ticks are throttled in a background tab", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.start("card-1", "Card"));
    // The clock moves ten minutes but no interval tick has run.
    act(() => {
      vi.setSystemTime(Date.now() + 10 * 60 * 1000);
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.remaining).toBe(15 * 60 - 1);
  });

  it("catches up on phases that finished while asleep, counting each session", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.start("card-1", "Card"));
    // 25 work + 5 break + 25 work + 2 minutes into the next break.
    act(() => {
      vi.setSystemTime(Date.now() + 57 * 60 * 1000);
    });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.sessions["card-1"]).toBe(2);
    expect(result.current.phase).toBe("break");
    expect(result.current.remaining).toBe(3 * 60 - 1);
    // One alert for the latest transition, not one per missed phase.
    expect(alertPhaseEnd).toHaveBeenCalledTimes(1);
  });

  it("does not let time pass while paused", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.start("card-1", "Card"));
    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    act(() => result.current.pause());
    const frozen = result.current.remaining;
    act(() => {
      vi.advanceTimersByTime(20 * 60 * 1000);
    });
    expect(result.current.remaining).toBe(frozen);
    act(() => result.current.resume());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.remaining).toBe(frozen - 1);
  });
});

describe("PomodoroProvider persistence", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("saves completed sessions and restores them on the next mount", () => {
    const first = renderHook(() => usePomodoro(), { wrapper });
    act(() => first.result.current.start("card-1", "Card"));
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });
    first.unmount();
    expect(JSON.parse(localStorage.getItem("pomodoroSessions") ?? "{}")).toEqual({ "card-1": 1 });

    const second = renderHook(() => usePomodoro(), { wrapper });
    expect(second.result.current.sessions["card-1"]).toBe(1);
  });
});

describe("PomodoroProvider settings", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses custom work and break lengths", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.updateSettings({ workMins: 1, breakMins: 2 }));
    act(() => result.current.start("card-1", "Card"));
    expect(result.current.remaining).toBe(60);
    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(result.current.phase).toBe("break");
    expect(result.current.remaining).toBe(120);
    expect(result.current.phaseTotal).toBe(120);
  });

  it("takes a long break after every Nth session", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() =>
      result.current.updateSettings({
        workMins: 1,
        breakMins: 1,
        longBreakMins: 3,
        longBreakEvery: 2,
      }),
    );
    act(() => result.current.start("card-1", "Card"));
    act(() => {
      vi.advanceTimersByTime(60 * 1000); // work 1 done
    });
    expect(result.current.remaining).toBe(60); // short break
    act(() => {
      vi.advanceTimersByTime(2 * 60 * 1000); // break + work 2
    });
    expect(result.current.phase).toBe("break");
    expect(result.current.remaining).toBe(180); // long break
    expect(result.current.sessions["card-1"]).toBe(2);
  });

  it("keeps the length of a running phase when settings change", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.start("card-1", "Card"));
    act(() => result.current.updateSettings({ workMins: 10 }));
    expect(result.current.remaining).toBe(25 * 60);
  });

  it("persists settings", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.updateSettings({ workMins: 40 }));
    expect(JSON.parse(localStorage.getItem("pomodoroSettings") ?? "{}").workMins).toBe(40);
  });
});

describe("PomodoroProvider alerts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(alertPhaseEnd).mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("alerts once at the end of each phase", () => {
    const { result } = renderHook(() => usePomodoro(), { wrapper });
    act(() => result.current.start("card-1", "My card"));
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });
    expect(alertPhaseEnd).toHaveBeenCalledTimes(1);
    expect(vi.mocked(alertPhaseEnd).mock.calls[0].slice(0, 2)).toEqual(["work", "My card"]);
    act(() => {
      vi.advanceTimersByTime(5 * 60 * 1000);
    });
    expect(alertPhaseEnd).toHaveBeenCalledTimes(2);
    expect(vi.mocked(alertPhaseEnd).mock.calls[1][0]).toBe("break");
  });
});
