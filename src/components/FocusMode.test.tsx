import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FocusMode from "./FocusMode";
import { makeCard, renderWithPomodoro } from "../test/render";
import { toDateString } from "../utils/recurrence";

const todayKey = `focus-${toDateString(new Date())}`;

const cards = [
  makeCard({ id: "a", title: "Alpha", status: "urgent" }),
  makeCard({ id: "b", title: "Beta" }),
  makeCard({ id: "c", title: "Gamma" }),
  makeCard({ id: "d", title: "Delta" }),
  makeCard({ id: "e", title: "Echo", stage: "done" }),
];

function setup(props: Partial<React.ComponentProps<typeof FocusMode>> = {}) {
  const onClose = vi.fn();
  const onCardDone = vi.fn();
  // Fake timers would stall userEvent's own delays, so let it advance them.
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  renderWithPomodoro(
    <FocusMode cards={cards} onClose={onClose} onCardDone={onCardDone} {...props} />,
  );
  return { onClose, onCardDone, user };
}

describe("FocusMode", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("opens the picker when nothing is selected for today", () => {
    setup();
    expect(screen.getByRole("dialog", { name: "Focus mode" })).toBeInTheDocument();
    expect(screen.getByText("Pick up to 3 cards to work on today")).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
  });

  it("keys the day on the local date, even when the UTC date has already rolled over", async () => {
    const tz = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      // 20:00 on 14 June in Los Angeles is already 15 June in UTC.
      vi.setSystemTime(new Date("2026-06-15T03:00:00Z"));
      const { user } = setup();
      await user.click(screen.getByText("Alpha"));
      expect(JSON.parse(localStorage.getItem("focus-2026-06-14") ?? "[]")).toEqual(["a"]);
      expect(localStorage.getItem("focus-2026-06-15")).toBeNull();
    } finally {
      process.env.TZ = tz;
    }
  });

  it("does not offer cards that are already done", () => {
    setup();
    expect(screen.queryByText("Echo")).toBeNull();
  });

  it("limits the selection to three cards and saves it for today", async () => {
    const { user } = setup();
    await user.click(screen.getByText("Alpha"));
    await user.click(screen.getByText("Beta"));
    await user.click(screen.getByText("Gamma"));
    expect(screen.getByText("3 remaining")).toBeInTheDocument();

    // The fourth card is shown as full and cannot be added.
    await user.click(screen.getByText("Delta"));
    expect(screen.getByText("3 remaining")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(todayKey) ?? "[]")).toEqual(["a", "b", "c"]);
  });

  it("restores today's saved selection and ignores ids of deleted cards", () => {
    localStorage.setItem(todayKey, JSON.stringify(["b", "ghost"]));
    setup();
    expect(screen.getByText("1 remaining")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark Beta done" })).toBeInTheDocument();
  });

  it("tolerates corrupt saved data", () => {
    localStorage.setItem(todayKey, "{not json");
    setup();
    expect(screen.getByText("Pick up to 3 cards to work on today")).toBeInTheDocument();
  });

  it("marks a card done and reports it", async () => {
    localStorage.setItem(todayKey, JSON.stringify(["a", "b"]));
    const { user, onCardDone } = setup();
    await user.click(screen.getByRole("button", { name: "Mark Alpha done" }));
    expect(onCardDone).toHaveBeenCalledWith("a");
    expect(screen.getByRole("button", { name: "Alpha is done" })).toBeDisabled();
    expect(screen.getByText("1 remaining")).toBeInTheDocument();
  });

  it("celebrates when every focus card is done", async () => {
    localStorage.setItem(todayKey, JSON.stringify(["a"]));
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Mark Alpha done" }));
    expect(screen.getByText("All done for today.")).toBeInTheDocument();
  });

  it("starts the pomodoro timer for a focus card", async () => {
    localStorage.setItem(todayKey, JSON.stringify(["a"]));
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /focus$/i }));
    expect(screen.getByText("25:00")).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText("24:57")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pause timer" }));
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByText("24:57")).toBeInTheDocument();
  });

  it("fades out, then calls onClose, when closed", async () => {
    const { user, onClose } = setup();
    await user.click(screen.getByRole("button", { name: "Close focus mode" }));
    expect(onClose).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes with Escape through the same fade", async () => {
    const { user, onClose } = setup();
    await user.keyboard("{Escape}");
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
