import { useRef, useState, CSSProperties, ReactNode } from "react";
import { X, Download, Upload } from "lucide-react";
import { usePomodoro } from "../types.constants";
import { requestNotifyPermission } from "../utils/pomodoroAlerts";
import { exportJSON } from "../utils/exportData";
import { useFocusTrap } from "../utils/useFocusTrap";
import { loadTheme, setTheme, type Theme } from "../utils/theme";
import {
  applyImport,
  countBundle,
  parseImport,
  type ImportBundle,
  type ImportMode,
} from "../utils/importData";
import { useIsMobile } from "../utils/useMediaQuery";
import { SHEET_MODAL, SHEET_OVERLAY } from "../utils/sheetStyles";

interface SettingsModalProps {
  onClose: () => void;
}

export default function SettingsModal({ onClose }: SettingsModalProps) {
  const mobile = useIsMobile();
  const { settings, updateSettings } = usePomodoro();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<ImportBundle | null>(null);
  const [importError, setImportError] = useState("");
  const [theme, setThemeState] = useState<Theme>(loadTheme);

  const chooseFile = async (file: File | undefined): Promise<void> => {
    setImportError("");
    setPending(null);
    if (!file) return;
    const result = parseImport(await file.text());
    if (result.ok) setPending(result.bundle);
    else setImportError(result.error);
    if (fileRef.current) fileRef.current.value = "";
  };

  const runImport = (mode: ImportMode): void => {
    if (!pending) return;
    applyImport(pending, mode);
    setPending(null);
    // Pages and the timer read storage once at startup, so reload to pick up the data.
    window.location.reload();
  };

  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, onClose);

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
      style={mobile ? { ...s.overlay, ...SHEET_OVERLAY } : s.overlay}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        style={mobile ? { ...s.modal, ...SHEET_MODAL } : s.modal}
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
          <Section title="Appearance">
            <div style={s.btnRow} role="radiogroup" aria-label="Theme">
              {(["dark", "light", "system"] as const).map((t) => (
                <button
                  key={t}
                  role="radio"
                  aria-checked={theme === t}
                  style={{
                    ...s.btn,
                    borderColor: theme === t ? "var(--jade)" : "var(--border)",
                    color: theme === t ? "var(--jade)" : "var(--muted)",
                  }}
                  onClick={() => {
                    setThemeState(t);
                    setTheme(t);
                  }}
                >
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </Section>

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

          <Section title="Data">
            <div style={s.btnRow}>
              <button style={s.btn} onClick={exportJSON}>
                <Download size={13} /> Export JSON
              </button>
              <button style={s.btn} onClick={() => fileRef.current?.click()}>
                <Upload size={13} /> Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                aria-label="Import JSON file"
                style={{ display: "none" }}
                onChange={(e) => void chooseFile(e.target.files?.[0])}
              />
            </div>
            {importError && (
              <p role="alert" style={s.error}>
                {importError}
              </p>
            )}
            {pending && (
              <div style={s.confirm}>
                {(() => {
                  const n = countBundle(pending);
                  return (
                    <p style={s.confirmText}>
                      Found {n.cards} cards, {n.archived} archived, {n.lists} lists.
                      <br />
                      Merge adds items that are not already here. Replace overwrites
                      your current data.
                    </p>
                  );
                })()}
                <div style={s.btnRow}>
                  <button style={s.btn} onClick={() => runImport("merge")}>
                    Merge
                  </button>
                  <button
                    style={{ ...s.btn, color: "var(--urgent)" }}
                    onClick={() => runImport("replace")}
                  >
                    Replace
                  </button>
                  <button style={s.btn} onClick={() => setPending(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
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
  // While typing, show exactly what the user typed (even an empty box). Settle on the
  // stored, clamped value when the field loses focus.
  const [draft, setDraft] = useState<string | null>(null);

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
        value={draft ?? String(value)}
        style={s.number}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parseInt(e.target.value, 10);
          if (!Number.isNaN(n)) onChange(n);
        }}
        onBlur={() => setDraft(null)}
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
  btnRow: { display: "flex", gap: 8, flexWrap: "wrap" },
  btn: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: "none",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--muted)",
    padding: "6px 12px",
    fontSize: 12,
    fontFamily: "'DM Mono', monospace",
    cursor: "pointer",
  },
  error: { margin: 0, fontSize: 12, color: "var(--urgent)" },
  confirm: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    padding: 12,
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
  },
  confirmText: { margin: 0, fontSize: 12, color: "var(--text)", lineHeight: 1.5 },
  hint: {
    margin: 0,
    fontFamily: "'DM Mono', monospace",
    fontSize: 10,
    color: "var(--faint)",
  },
};
