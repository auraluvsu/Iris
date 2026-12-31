import { useState, useEffect, useRef } from "react";
import "./index.css";
import Topbar, { type Page } from "./components/Topbar";
import TasksPage from "./pages/TasksPage";
import ListsPage from "./pages/ListsPage";
import CalendarPage from "./pages/CalendarPage";
import FocusMode from "./components/FocusMode";
import SettingsModal from "./components/SettingsModal";
import StatsPanel from "./components/StatsPanel";
import AccountModal from "./components/AccountModal";
import ShortcutsHelp from "./components/ShortcutsHelp";
import BottomNav from "./components/BottomNav";
import { useIsMobile } from "./utils/useMediaQuery";
import { isOverlayOpen, keyInfo, shortcutAction } from "./utils/shortcuts";
import { usePomodoro } from "./types.constants";
import { PomodoroFloating } from "./components/PomodoroTimer";
import { PomodoroProvider } from "./utils/pomodoroContext";
import { load, save, isCardArray } from "./utils/storage";
import { accountsEnabled } from "./utils/neon";
import { AUTH_FAILED_PARAM } from "./utils/auth";
import { AccountProvider } from "./utils/accountContext";
import { useAccount } from "./utils/useAccount";
import { useSync } from "./utils/useSync";
import { moveToStage } from "./utils/recurrence";
import type { Card } from "./types";

function Dashboard() {
  const [page, setPage] = useState<Page>("tasks");
  const [focusOpen, setFocusOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(
    () => accountsEnabled && new URLSearchParams(window.location.search).has(AUTH_FAILED_PARAM),
  );
  const [accountOpen, setAccountOpen] = useState(googleFailed);
  const { user } = useAccount();
  const sync = useSync();
  // Closing the "whose data is this" question leaves sync paused. The account button asks again.
  const [chooseLater, setChooseLater] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const pom = usePomodoro();
  const mobile = useIsMobile();
  const [visible, setVisible] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const handleFocusDone = (cardId: string): void => {
    const cards = load<Card[]>("cards", [], isCardArray);
    save("cards", moveToStage(cards, cardId, "done"));
    setReloadKey((k) => k + 1);
  };

  const getLiveCards = (): Card[] => load<Card[]>("cards", [], isCardArray);

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      const action = shortcutAction(keyInfo(e));
      if (!action || action === "new-card") return; // new-card is handled by the board
      if (focusOpen || settingsOpen || statsOpen || helpOpen || isOverlayOpen()) return;
      e.preventDefault();
      switch (action) {
        case "focus":
          setFocusOpen(true);
          break;
        case "settings":
          setSettingsOpen(true);
          break;
        case "help":
          setHelpOpen(true);
          break;
        case "page-tasks":
          setPage("tasks");
          break;
        case "page-lists":
          setPage("lists");
          break;
        case "page-calendar":
          setPage("calendar");
          break;
        case "timer-toggle":
          if (pom.cardId) (pom.running ? pom.pause : pom.resume)();
          break;
        case "search":
          setPage("tasks");
          // The cards page mounts on the next commit, so focus once it is in the DOM.
          requestAnimationFrame(() => searchRef.current?.focus());
          break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [focusOpen, settingsOpen, statsOpen, helpOpen, pom]);

  // Drop the failure marker so a reload does not show the message again.
  useEffect(() => {
    if (googleFailed) window.history.replaceState(null, "", window.location.pathname);
  }, [googleFailed]);

  useEffect(() => {
    requestAnimationFrame(() => setTimeout(() => setVisible(true), 30));
  }, []);

  return (
    <div
      className="app-shell"
      style={{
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
        onAccount={accountsEnabled ? () => setAccountOpen(true) : undefined}
        signedIn={user !== null}
      />
      {page === "tasks" && <TasksPage key={reloadKey} searchRef={searchRef} />}
      {page === "lists" && <ListsPage />}
      {page === "calendar" && <CalendarPage key={reloadKey} />}
      {mobile && <BottomNav page={page} setPage={setPage} />}
      <PomodoroFloating />
      {helpOpen && <ShortcutsHelp onClose={() => setHelpOpen(false)} />}
      {statsOpen && <StatsPanel onClose={() => setStatsOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      {(accountOpen || (sync.status === "choose" && !chooseLater)) && (
        <AccountModal
          sync={sync}
          onClose={() => {
            setAccountOpen(false);
            setChooseLater(true);
            setGoogleFailed(false);
          }}
          initialError={googleFailed ? "Google sign-in did not finish. Try again." : ""}
        />
      )}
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
    <AccountProvider>
      <PomodoroProvider>
        <Dashboard />
      </PomodoroProvider>
    </AccountProvider>
  );
}
