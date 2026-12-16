import type { Card } from "../types";
import { load, isCardArray, isArray, SCHEMA_VERSION } from "./storage";
import {
  loadSessions,
  loadSettings,
  type PomodoroSettings,
  type Sessions,
} from "./pomodoroSettings";

interface ExportPayload {
  exportedAt: string;
  version: number;
  cards: Card[];
  archived: Card[];
  lists: unknown[];
  pomodoroSessions: Sessions;
  pomodoroSettings: PomodoroSettings;
}

/**
 * Collects all app data from localStorage and triggers a JSON download.
 */
export function exportJSON(): void {
  const cards = load<Card[]>("cards", [], isCardArray);
  const archived = load<Card[]>("archived", [], isCardArray);
  const lists = load<unknown[]>("lists", [], isArray);

  const payload: ExportPayload = {
    exportedAt: new Date().toISOString(),
    version: SCHEMA_VERSION,
    cards,
    archived,
    lists,
    pomodoroSessions: loadSessions(),
    pomodoroSettings: loadSettings(),
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dashboard-export-${formatDateStamp()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function formatDateStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
