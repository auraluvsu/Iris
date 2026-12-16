import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ActionSheet from "./ActionSheet";

describe("ActionSheet", () => {
  it("is a labelled dialog listing its actions and a cancel button", () => {
    render(
      <ActionSheet
        title="Write docs"
        actions={[{ id: "archive", label: "Archive" }]}
        onSelect={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByRole("dialog", { name: "Write docs" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Archive" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("runs the chosen action, then closes", async () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    render(
      <ActionSheet
        title="T"
        actions={[{ id: "delete", label: "Delete", danger: true }]}
        onSelect={onSelect}
        onClose={onClose}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onSelect).toHaveBeenCalledWith("delete");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Cancel and on Escape without running anything", async () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <ActionSheet
        title="T"
        actions={[{ id: "go", label: "Go" }]}
        onSelect={onSelect}
        onClose={onClose}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
