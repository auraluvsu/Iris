import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StatsPanel from "./StatsPanel";
import { makeCard, renderWithPomodoro } from "../test/render";

describe("StatsPanel", () => {
  it("explains the empty state", () => {
    renderWithPomodoro(<StatsPanel onClose={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Last 7 days" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "0 cards completed in the last 7 days" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No sessions yet/)).toBeInTheDocument();
  });

  it("counts recent completions from active and archived cards", () => {
    const now = new Date().toISOString();
    localStorage.setItem(
      "cards",
      JSON.stringify([makeCard({ id: "a", stage: "done", completedAt: now })]),
    );
    localStorage.setItem(
      "archived",
      JSON.stringify([makeCard({ id: "b", stage: "done", completedAt: now })]),
    );
    renderWithPomodoro(<StatsPanel onClose={vi.fn()} />);
    expect(
      screen.getByRole("img", { name: "2 cards completed in the last 7 days" }),
    ).toBeInTheDocument();
  });

  it("lists pomodoro sessions per card, most first", () => {
    localStorage.setItem(
      "cards",
      JSON.stringify([makeCard({ id: "a", title: "Alpha" }), makeCard({ id: "b", title: "Beta" })]),
    );
    localStorage.setItem("pomodoroSessions", JSON.stringify({ a: 1, b: 4 }));
    renderWithPomodoro(<StatsPanel onClose={vi.fn()} />);
    const rows = screen.getAllByRole("listitem");
    expect(within(rows[0]).getByText("Beta")).toBeInTheDocument();
    expect(within(rows[0]).getByText("4🍅")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Alpha")).toBeInTheDocument();
  });

  it("closes from the button", async () => {
    const onClose = vi.fn();
    renderWithPomodoro(<StatsPanel onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Close stats" }));
    expect(onClose).toHaveBeenCalled();
  });
});
