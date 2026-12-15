import { useState, useEffect } from "react";
import "./index.css";
import Topbar, { type Page } from "./components/Topbar";
import TasksPage from "./pages/TasksPage";
import ListsPage from "./pages/ListsPage";
import CalendarPage from "./pages/CalendarPage";
import FocusMode from "./components/FocusMode";
import SettingsModal from "./components/SettingsModal";
import StatsPanel from "./components/StatsPanel";
import { PomodoroFloating } from "./components/PomodoroTimer";
import { PomodoroProvider } from "./utils/pomodoroContext";
import { load, save, isCardArray } from "./utils/storage";
import { moveToStage } from "./utils/recurrence";
import type { Card } from "./types";

function Dashboard() {
  const [page, setPage] = useState<Page>("tasks");
  const [focusOpen, setFocusOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const handleFocusDone = (cardId: string): void => {
    const cards = load<Card[]>("cards", [], isCardArray);
    save("cards", moveToStage(cards, cardId, "done"));
    setReloadKey((k) => k + 1);
  };

  const getLiveCards = (): Card[] => load<Card[]>("cards", [], isCardArray);

  useEffect(() => {
    requestAnimationFrame(() => setTimeout(() => setVisible(true), 30));
  }, []);

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : "translateY(6px)",
        transition: "opacity 0.45s ease, transform 0.45s ease",
      }}
    >
      <Topbar
        page={page}
        setPage={setPage}
        onFocus={() => setFocusOpen(true)}
        onSettings={() => setSettingsOpen(true)}
        onStats={() => setStatsOpen(true)}
      />
      {page === "tasks" && <TasksPage key={reloadKey} />}
      {page === "lists" && <ListsPage />}
      {page === "calendar" && <CalendarPage key={reloadKey} />}
      <PomodoroFloating />
      {statsOpen && <StatsPanel onClose={() => setStatsOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {focusOpen && (
        <FocusMode
          cards={getLiveCards()}
          onClose={() => setFocusOpen(false)}
          onCardDone={handleFocusDone}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <PomodoroProvider>
      <Dashboard />
    </PomodoroProvider>
  );
}
