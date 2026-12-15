import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CalendarPage from "./CalendarPage";
import { makeCard } from "../test/render";
import { toDateString } from "../utils/recurrence";

const today = toDateString(new Date());

function phone(): void {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  );
}

describe("CalendarPage on a phone", () => {
  beforeEach(() => {
    phone();
    localStorage.setItem(
      "cards",
      JSON.stringify([
        makeCard({ id: "a", title: "Pay rent", dueDate: today }),
        makeCard({ id: "b", title: "Book flights", dueDate: "2000-01-01" }),
      ]),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("lists the cards due on the selected day, starting with today", () => {
    render(<CalendarPage />);
    const agenda = screen.getByRole("region", { name: "Selected day" });
    expect(within(agenda).getByRole("button", { name: "Pay rent" })).toBeInTheDocument();
    expect(within(agenda).queryByText("Book flights")).toBeNull();
  });

  it("says so when nothing is due on the picked day", async () => {
    render(<CalendarPage />);
    const days = screen.getAllByRole("button", { pressed: false });
    const empty = days.find((d) => /, 0 cards$/.test(d.getAttribute("aria-label") ?? ""));
    expect(empty).toBeDefined();
    await userEvent.click(empty!);
    expect(screen.getByText("Nothing due this day.")).toBeInTheDocument();
  });

  it("adds a card pre-dated to the selected day", async () => {
    render(<CalendarPage />);
    await userEvent.click(screen.getByRole("button", { name: /Add card/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByDisplayValue(today)).toBeInTheDocument();
  });
});
