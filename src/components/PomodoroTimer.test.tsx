import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PomodoroFloating, PomodoroInline } from "./PomodoroTimer";
import { renderWithPomodoro } from "../test/render";

function setup() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  renderWithPomodoro(
    <>
      <PomodoroInline cardId="c1" cardTitle="Card one" />
      <PomodoroInline cardId="c2" cardTitle="Card two" />
      <PomodoroFloating />
    </>,
  );
  return { user };
}

describe("Pomodoro UI", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows idle state with the configured work length and zero sessions", () => {
    setup();
    expect(screen.getAllByText("25:00")).toHaveLength(2);
    expect(screen.getAllByText("0 sessions completed")).toHaveLength(2);
  });

  it("uses the saved work length in the idle display", () => {
    localStorage.setItem("pomodoroSettings", JSON.stringify({ workMins: 50 }));
    setup();
    expect(screen.getAllByText("50:00")).toHaveLength(2);
  });

  it("counts down on the card that was started and offers to switch on the other", async () => {
    const { user } = setup();
    await user.click(screen.getAllByRole("button", { name: "Start timer" })[0]);
    act(() => {
      vi.advanceTimersByTime(65_000);
    });
    expect(screen.getByText("23:55")).toBeInTheDocument();
    expect(screen.getByText("Focus")).toBeInTheDocument();
    expect(screen.getByText("Timer running on another card")).toBeInTheDocument();
  });

  it("pauses, resumes, and stops", async () => {
    const { user } = setup();
    await user.click(screen.getAllByRole("button", { name: "Start timer" })[0]);
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    await user.click(screen.getByRole("button", { name: "Pause timer" }));
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(screen.getByText("24:50")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Resume timer" }));
    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.getByText("24:45")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Stop timer" }));
    expect(screen.getAllByText("25:00")).toHaveLength(2);
  });

  it("moves to a break and records a session when the work phase ends", async () => {
    const { user } = setup();
    await user.click(screen.getAllByRole("button", { name: "Start timer" })[0]);
    act(() => {
      vi.advanceTimersByTime(25 * 60 * 1000);
    });
    expect(screen.getByText("Break")).toBeInTheDocument();
    expect(screen.getByText("05:00")).toBeInTheDocument();
    expect(screen.getByText("1 session completed")).toBeInTheDocument();
  });

  it("shows the floating timer only after detaching", async () => {
    const { user } = setup();
    await user.click(screen.getAllByRole("button", { name: "Start timer" })[0]);
    expect(screen.queryByTitle("Return to card")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Detach to floating timer" }));
    expect(screen.getByTitle("Return to card")).toBeInTheDocument();
    expect(screen.getByText("Running in background")).toBeInTheDocument();
    await user.click(screen.getByTitle("Return to card"));
    expect(screen.queryByTitle("Return to card")).toBeNull();
  });
});
