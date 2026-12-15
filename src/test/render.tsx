import { ReactElement, StrictMode } from "react";
import { render, type RenderResult } from "@testing-library/react";
import { PomodoroProvider } from "../utils/pomodoroContext";
import type { Card } from "../types";

/** Renders a component inside the Pomodoro provider (and StrictMode, like the real app). */
export function renderWithPomodoro(ui: ReactElement): RenderResult {
  return render(
    <StrictMode>
      <PomodoroProvider>{ui}</PomodoroProvider>
    </StrictMode>,
  );
}

export function makeCard(over: Partial<Card> = {}): Card {
  return {
    id: "c1",
    title: "Write docs",
    desc: "",
    status: "lenient",
    stage: "todo",
    subcards: [],
    links: [],
    dueDate: "",
    ...over,
  };
}
