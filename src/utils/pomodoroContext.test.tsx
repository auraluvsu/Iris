import { StrictMode, ReactNode } from "react";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PomodoroProvider } from "./pomodoroContext";
import { usePomodoro } from "../types.constants";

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
