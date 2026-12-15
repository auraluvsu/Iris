import { useState, useEffect } from "react";
import "./index.css";
import Topbar from "./components/Topbar";
import TasksPage from "./pages/TasksPage";
import ListsPage from "./pages/ListsPage";
import FocusMode from "./components/FocusMode";
import SettingsModal from "./components/SettingsModal";
import { PomodoroFloating } from "./components/PomodoroTimer";
import { PomodoroProvider } from "./utils/pomodoroContext";
import { load, save, isCardArray } from "./utils/storage";
import type { Card } from "./types";

function Dashboard() {
  const [page, setPage] = useState<"tasks" | "lists">("tasks");
  const [focusOpen, setFocusOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const handleFocusDone = (cardId: string): void => {
    const cards = load<Card[]>("cards", [], isCardArray);
    const updated = cards.map((c) =>
      c.id === cardId ? { ...c, stage: "done" as const } : c,
    );
    save("cards", updated);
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
      />
      {page === "tasks" ? <TasksPage key={reloadKey} /> : <ListsPage />}
      <PomodoroFloating />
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
