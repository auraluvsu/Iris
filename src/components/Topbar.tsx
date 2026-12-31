import {
  LayoutGrid,
  List,
  Focus,
  Download,
  Settings,
  CalendarDays,
  BarChart3,
  CircleUser,
} from "lucide-react";
import { ReactNode } from "react";
import { exportJSON } from "../utils/exportData";
import { useIsMobile } from "../utils/useMediaQuery";

export type Page = "tasks" | "lists" | "calendar";

interface TopbarProps {
  page: Page;
  setPage: (page: Page) => void;
  onFocus: () => void;
  onSettings: () => void;
  onStats: () => void;
  /** Left out when the build has no accounts. */
  onAccount?: () => void;
  signedIn?: boolean;
}

export default function Topbar({
  page,
  setPage,
  onFocus,
  onSettings,
  onStats,
  onAccount,
  signedIn,
}: TopbarProps) {
  const accountLabel = signedIn ? "Account" : "Sign in";
  const mobile = useIsMobile();

  // On phones the page tabs live in the bottom bar, and export lives in Settings.
  if (mobile) {
    return (
      <header style={{ ...styles.header, ...styles.headerMobile }}>
        <span style={styles.logo}>
          <img src="/favicon.svg" alt="" style={styles.logoImg} />
          Iris
        </span>
        <div style={{ ...styles.actions, gap: 6 }}>
          <ActionBtn onClick={onFocus} icon={<Focus size={18} />} label="Focus" accent iconOnly />
          <ActionBtn onClick={onStats} icon={<BarChart3 size={18} />} label="Stats" iconOnly />
          <ActionBtn onClick={onSettings} icon={<Settings size={18} />} label="Settings" iconOnly />
          {onAccount && (
            <ActionBtn
              onClick={onAccount}
              icon={<CircleUser size={18} />}
              label={accountLabel}
              iconOnly
            />
          )}
        </div>
      </header>
    );
  }

  return (
    <header style={styles.header}>
      <span style={styles.logo}>
        <img src="/favicon.svg" alt="iris" style={styles.logoImg} />
        Iris
      </span>
      <nav style={styles.nav}>
        <TabBtn
          active={page === "tasks"}
          onClick={() => setPage("tasks")}
          icon={<LayoutGrid size={14} />}
        >
          Cards
        </TabBtn>
        <TabBtn
          active={page === "lists"}
          onClick={() => setPage("lists")}
          icon={<List size={14} />}
        >
          Lists
        </TabBtn>
        <TabBtn
          active={page === "calendar"}
          onClick={() => setPage("calendar")}
          icon={<CalendarDays size={14} />}
        >
          Calendar
        </TabBtn>
      </nav>
      <div style={styles.actions}>
        <ActionBtn onClick={onFocus} icon={<Focus size={14} />} label="Focus" accent />
        <ActionBtn onClick={exportJSON} icon={<Download size={14} />} label="Export" />
        <ActionBtn onClick={onStats} icon={<BarChart3 size={14} />} label="Stats" />
        <ActionBtn onClick={onSettings} icon={<Settings size={14} />} label="Settings" />
        {onAccount && (
          <ActionBtn onClick={onAccount} icon={<CircleUser size={14} />} label={accountLabel} />
        )}
      </div>
    </header>
  );
}

interface TabBtnProps {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}

function TabBtn({ active, onClick, icon, children }: TabBtnProps) {
  return (
    <button
      onClick={onClick}
      style={{
        ...styles.tab,
        color: active ? "var(--jade)" : "var(--muted)",
        borderBottom: active ? "2px solid var(--jade)" : "2px solid transparent",
      }}
    >
      {icon}
      {children}
    </button>
  );
}

interface ActionBtnProps {
  onClick: () => void;
  icon: ReactNode;
  label: string;
  accent?: boolean;
  /** Show only the icon (the label becomes the accessible name). */
  iconOnly?: boolean;
}

function ActionBtn({ onClick, icon, label, accent, iconOnly }: ActionBtnProps) {
  return (
    <button
      onClick={onClick}
      aria-label={iconOnly ? label : undefined}
      title={iconOnly ? label : undefined}
      style={{
        ...styles.action,
        ...(iconOnly ? styles.actionIconOnly : {}),
        background: accent ? "var(--jade-glow)" : "none",
        border: accent ? "1px solid var(--jade)" : "1px solid var(--border)",
        color: accent ? "var(--jade)" : "var(--muted)",
      }}
    >
      {icon} {iconOnly ? null : label}
    </button>
  );
}

const styles = {
  header: {
    height: 52,
    display: "flex" as const,
    alignItems: "center" as const,
    justifyContent: "space-between" as const,
    padding: "0 24px",
    background: "var(--surface)",
    borderBottom: "1px solid var(--border)",
    position: "sticky" as const,
    top: 0,
    zIndex: 10,
  },
  headerMobile: {
    padding: "env(safe-area-inset-top, 0px) 12px 0",
    height: "calc(52px + env(safe-area-inset-top, 0px))",
    flexShrink: 0,
  },
  actionIconOnly: {
    width: 40,
    height: 40,
    padding: 0,
    justifyContent: "center" as const,
  },
  logo: {
    display: "flex" as const,
    alignItems: "center" as const,
    gap: 8,
    fontFamily: "'DM Mono', monospace",
    fontSize: 13,
    color: "var(--muted)",
    letterSpacing: "0.08em",
  },
  logoImg: {
    height: 28,
    width: 28,
  },
  nav: { display: "flex" as const, gap: 4 },
  tab: {
    display: "flex" as const,
    alignItems: "center" as const,
    gap: 6,
    background: "none",
    border: "none",
    padding: "0 14px",
    height: 52,
    fontSize: 13,
    fontFamily: "'DM Mono', monospace",
    letterSpacing: "0.04em",
    transition: "color 0.15s",
    cursor: "pointer" as const,
  },
  actions: { display: "flex" as const, gap: 8, alignItems: "center" as const },
  action: {
    display: "flex" as const,
    alignItems: "center" as const,
    gap: 6,
    borderRadius: "var(--radius)",
    padding: "6px 12px",
    fontSize: 12,
    fontFamily: "'DM Mono', monospace",
    cursor: "pointer" as const,
    letterSpacing: "0.03em",
  },
};
