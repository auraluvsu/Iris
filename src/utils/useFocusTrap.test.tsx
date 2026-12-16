import { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useFocusTrap } from "./useFocusTrap";

function Dialog({ onEscape }: { onEscape?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, onEscape);
  return (
    <div ref={ref} role="dialog">
      <button>first</button>
      <button>middle</button>
      <button>last</button>
    </div>
  );
}

function Harness({ onEscape }: { onEscape?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      {open && <Dialog onEscape={onEscape ?? (() => setOpen(false))} />}
    </>
  );
}

describe("useFocusTrap", () => {
  it("moves focus into the dialog on mount", () => {
    render(<Dialog />);
    expect(screen.getByText("first")).toHaveFocus();
  });

  it("wraps Tab from last to first and Shift+Tab from first to last", () => {
    render(<Dialog />);
    screen.getByText("last").focus();
    fireEvent.keyDown(screen.getByText("last"), { key: "Tab" });
    expect(screen.getByText("first")).toHaveFocus();
    fireEvent.keyDown(screen.getByText("first"), { key: "Tab", shiftKey: true });
    expect(screen.getByText("last")).toHaveFocus();
  });

  it("does not interfere with Tab in the middle", () => {
    render(<Dialog />);
    screen.getByText("middle").focus();
    const notPrevented = fireEvent.keyDown(screen.getByText("middle"), { key: "Tab" });
    expect(notPrevented).toBe(true);
  });

  it("calls onEscape", () => {
    const onEscape = vi.fn();
    render(<Dialog onEscape={onEscape} />);
    fireEvent.keyDown(screen.getByText("first"), { key: "Escape" });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("restores focus to the opener when the dialog closes", () => {
    render(<Harness />);
    const opener = screen.getByText("open");
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByText("first")).toHaveFocus();
    fireEvent.keyDown(screen.getByText("first"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });
});

describe("useFocusTrap re-renders", () => {
  it("keeps focus on the element the user moved to when the parent re-renders", () => {
    function Counter() {
      const [n, setN] = useState(0);
      const ref = useRef<HTMLDivElement>(null);
      useFocusTrap(ref, () => undefined);
      return (
        <div ref={ref} role="dialog">
          <button>first</button>
          <button onClick={() => setN(n + 1)}>count {n}</button>
        </div>
      );
    }
    render(<Counter />);
    const second = screen.getByText("count 0");
    second.focus();
    fireEvent.click(second);
    expect(screen.getByText("count 1")).toHaveFocus();
  });
});

describe("useFocusTrap with focus outside the dialog", () => {
  it("still handles Escape when focus was moved out of the dialog", () => {
    const onEscape = vi.fn();
    render(
      <>
        <button>outside</button>
        <Dialog onEscape={onEscape} />
      </>,
    );
    screen.getByText("outside").focus();
    fireEvent.keyDown(screen.getByText("outside"), { key: "Escape" });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("pulls focus back in when Tab is pressed from outside", () => {
    render(
      <>
        <button>outside</button>
        <Dialog />
      </>,
    );
    screen.getByText("outside").focus();
    fireEvent.keyDown(screen.getByText("outside"), { key: "Tab" });
    expect(screen.getByText("first")).toHaveFocus();
  });

  it("restores focus to the opener even when the dialog autofocuses an input", () => {
    function AutoDialog({ onClose }: { onClose: () => void }) {
      const ref = useRef<HTMLDivElement>(null);
      useFocusTrap(ref, onClose);
      return (
        <div ref={ref} role="dialog">
          <input autoFocus aria-label="title" />
        </div>
      );
    }
    function App() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>open</button>
          {open && <AutoDialog onClose={() => setOpen(false)} />}
        </>
      );
    }
    render(<App />);
    const opener = screen.getByText("open");
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByLabelText("title")).toHaveFocus();
    fireEvent.keyDown(screen.getByLabelText("title"), { key: "Escape" });
    expect(opener).toHaveFocus();
  });
});
