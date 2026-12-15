import { useEffect, CSSProperties, ReactNode } from "react";
import { X } from "lucide-react";
import { usePomodoro } from "../types.constants";
import { requestNotifyPermission } from "../utils/pomodoroAlerts";

interface SettingsModalProps {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: SettingsModalProps) {
  const { settings, updateSettings } = usePomodoro();

  useEffect(() => {
    const handler = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const toggleNotify = async (checked: boolean): Promise<void> => {
    if (!checked) {
      updateSettings({ notify: false });
      return;
    }
    const granted = await requestNotifyPermission();
    updateSettings({ notify: granted });
    if (!granted) alert("Notifications are blocked for this site in your browser.");
  };

  return (
    <div
      style={s.overlay}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        style={s.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div style={s.header}>
          <span id="settings-title" style={s.heading}>
            Settings
          </span>
          <button style={s.closeBtn} onClick={onClose} aria-label="Close settings">
            <X size={15} />
          </button>
        </div>

        <div style={s.body}>
          <Section title="Pomodoro">
            <NumberField
              id="set-work"
              label="Work (minutes)"
              value={settings.workMins}
              min={1}
              max={180}
              onChange={(n) => updateSettings({ workMins: n })}
            />
            <NumberField
              id="set-break"
              label="Break (minutes)"
              value={settings.breakMins}
              min={1}
              max={60}
              onChange={(n) => updateSettings({ breakMins: n })}
            />
            <NumberField
              id="set-long"
              label="Long break (minutes)"
              value={settings.longBreakMins}
              min={1}
              max={120}
              onChange={(n) => updateSettings({ longBreakMins: n })}
            />
            <NumberField
              id="set-every"
              label="Long break every N sessions (0 = off)"
              value={settings.longBreakEvery}
              min={0}
              max={12}
              onChange={(n) => updateSettings({ longBreakEvery: n })}
            />
            <p style={s.hint}>
              Changes apply to the next phase. A running phase keeps its length.
            </p>
          </Section>

          <Section title="Alerts">
            <CheckField
              id="set-sound"
              label="Play a sound when a phase ends"
              checked={settings.sound}
              onChange={(v) => updateSettings({ sound: v })}
            />
            <CheckField
              id="set-notify"
              label="Show a browser notification when a phase ends"
              checked={settings.notify}
              onChange={(v) => void toggleNotify(v)}
            />
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={s.section}>
      <h2 style={s.sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}

interface NumberFieldProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}

function NumberField({ id, label, value, min, max, onChange }: NumberFieldProps) {
  return (
    <div style={s.row}>
      <label htmlFor={id} style={s.label}>
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        style={s.number}
        onChange={(e) => {
          const n = parseInt(e.target.value, 10);
          if (!Number.isNaN(n)) onChange(n);
        }}
      />
    </div>
  );
}

interface CheckFieldProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function CheckField({ id, label, checked, onChange }: CheckFieldProps) {
  return (
    <div style={s.row}>
      <label htmlFor={id} style={s.label}>
        {label}
      </label>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        style={{ accentColor: "var(--jade)", width: 16, height: 16 }}
      />
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.65)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    backdropFilter: "blur(3px)",
  },
  modal: {
    background: "var(--surface)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-lg)",
    width: 480,
    maxWidth: "95vw",
    maxHeight: "92vh",
    display: "flex",
    flexDirection: "column",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "15px 20px",
    borderBottom: "1px solid var(--border)",
  },
  heading: {
    fontFamily: "'DM Mono', monospace",
    fontSize: 13,
    color: "var(--text)",
    letterSpacing: "0.04em",
  },
  closeBtn: {
    background: "none",
    border: "none",
    color: "var(--muted)",
    padding: 4,
    display: "flex",
    cursor: "pointer",
  },
  body: {
    padding: "18px 20px",
    display: "flex",
    flexDirection: "column",
    gap: 22,
    overflowY: "auto",
  },
  section: { display: "flex", flexDirection: "column", gap: 10 },
  sectionTitle: {
    margin: 0,
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    fontWeight: 400,
    color: "var(--muted)",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  label: { fontSize: 13, color: "var(--text)" },
  number: {
    width: 72,
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "6px 8px",
    color: "var(--text)",
    fontSize: 13,
    textAlign: "right",
  },
  hint: {
    margin: 0,
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    color: "var(--faint)",
  },
};
