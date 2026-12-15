import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UndoToast from "./UndoToast";

describe("UndoToast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the message and runs undo then dismiss on click", () => {
    const onUndo = vi.fn();
    const onDismiss = vi.fn();
    render(<UndoToast message='Deleted "A"' onUndo={onUndo} onDismiss={onDismiss} />);
    expect(screen.getByRole("status")).toHaveTextContent('Deleted "A"');
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("dismisses itself after the duration", () => {
    const onDismiss = vi.fn();
    render(<UndoToast message="x" onUndo={vi.fn()} onDismiss={onDismiss} duration={1000} />);
    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
