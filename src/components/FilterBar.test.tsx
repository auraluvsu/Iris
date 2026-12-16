import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import FilterBar from "./FilterBar";
import { EMPTY_FILTERS, type CardFilters } from "../utils/filterCards";

let latest: CardFilters = EMPTY_FILTERS;

function Harness({ tags = ["home", "work"] }: { tags?: string[] }) {
  const [filters, setFilters] = useState<CardFilters>(EMPTY_FILTERS);
  const handleChange = (next: CardFilters): void => {
    latest = next; // record what the bar reported, for assertions
    setFilters(next);
  };
  return (
    <FilterBar
      filters={filters}
      onChange={handleChange}
      tags={tags}
      matchCount={2}
      totalCount={5}
    />
  );
}

describe("FilterBar", () => {
  it("shows no summary until a filter is active", () => {
    render(<Harness />);
    expect(screen.queryByText(/of 5 cards/)).toBeNull();
  });

  it("updates the query and shows a match count", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText("Search cards"), "milk");
    expect(latest.query).toBe("milk");
    expect(screen.getByText("2 of 5 cards")).toBeInTheDocument();
  });

  it("toggles status, stage, due, and tag filters", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Urgent" }));
    await user.click(screen.getByRole("button", { name: "Working On" }));
    await user.click(screen.getByRole("button", { name: "Within 5 days" }));
    await user.click(screen.getByRole("button", { name: "work" }));
    expect(latest).toMatchObject({
      statuses: ["urgent"],
      stages: ["inprogress"],
      due: ["soon"],
      tags: ["work"],
    });
    expect(screen.getByRole("button", { name: "Urgent" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Urgent" }));
    expect(latest.statuses).toEqual([]);
  });

  it("clears everything", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText("Search cards"), "x");
    await user.click(screen.getByRole("button", { name: "Pressing" }));
    await user.click(screen.getByRole("button", { name: /Clear/ }));
    expect(latest).toEqual(EMPTY_FILTERS);
  });

  it("clears the query with Escape", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText("Search cards"), "abc{Escape}");
    expect(latest.query).toBe("");
  });

  it("hides the tag group when no card has tags", () => {
    render(<Harness tags={[]} />);
    expect(screen.queryByRole("group", { name: "Tags" })).toBeNull();
  });
});

describe("FilterBar on a phone", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const phone = (): void => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      })),
    );
  };

  it("keeps the filters collapsed until the toggle is pressed", async () => {
    phone();
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.queryByRole("group", { name: "Priority" })).toBeNull();
    const toggle = screen.getByRole("button", { name: "Filters" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "Priority" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Tags" })).toBeInTheDocument();
  });

  it("shows how many filters are on, and clears them even when collapsed", async () => {
    phone();
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("button", { name: "Urgent" }));
    await user.click(screen.getByRole("button", { name: "work" }));
    await user.click(screen.getByRole("button", { name: /^Filters, 2 active/ }));
    expect(screen.queryByRole("group", { name: "Priority" })).toBeNull();
    expect(screen.getByText("2 of 5 cards")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Clear/ }));
    expect(latest).toEqual(EMPTY_FILTERS);
  });
});
