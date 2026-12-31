import { useRef, useState, type CSSProperties, type FormEvent } from "react";
import { X } from "lucide-react";
import {
  confirmEmail,
  resetPassword,
  sendCode,
  sendPasswordCode,
  signIn,
  signInWithGoogle,
  signUp,
  toAuthFailure,
} from "../utils/auth";
import { SHEET_MODAL, SHEET_OVERLAY } from "../utils/sheetStyles";
import type { Sync, SyncStatus } from "../utils/useSync";
import { useAccount } from "../utils/useAccount";
import { useFocusTrap } from "../utils/useFocusTrap";
import { useIsMobile } from "../utils/useMediaQuery";

type Mode = "signin" | "signup" | "confirm" | "forgot" | "reset";

const TEXT: Record<Mode, { title: string; submit: string }> = {
  signin: { title: "Sign in", submit: "Sign in" },
  signup: { title: "Create account", submit: "Create account" },
  confirm: { title: "Confirm your email", submit: "Confirm" },
  forgot: { title: "Reset password", submit: "Email me a code" },
  reset: { title: "Reset password", submit: "Set password and sign in" },
};

const MIN_PASSWORD = 8;

const SYNC_TEXT: Record<SyncStatus, string> = {
  off: "",
  syncing: "Syncing…",
  synced: "Cards, lists and timer settings are synced.",
  failed: "Not synced. Changes are safe on this device and Iris will try again.",
  choose: "",
};

interface AccountModalProps {
  sync: Sync;
  onClose: () => void;
  /** Shown when the dialog opens, for example after a failed Google sign-in. */
  initialError?: string;
}

export default function AccountModal({ sync, onClose, initialError = "" }: AccountModalProps) {
  const mobile = useIsMobile();
  const { user, refresh } = useAccount();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, onClose);

  const go = (next: Mode): void => {
    setMode(next);
    setCode("");
    setError("");
    setNotice("");
  };

  const run = async (action: () => Promise<void>): Promise<void> => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      const failure = toAuthFailure(e);
      // Neon emails a fresh code when someone signs in before confirming their address.
      if (failure.reason === "unverified") go("confirm");
      else setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const leave = async (clear: boolean): Promise<void> => {
    setBusy(true);
    setError("");
    try {
      await sync.leave(clear);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const finish = async (): Promise<void> => {
    await refresh();
    onClose();
  };

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    void run(async () => {
      switch (mode) {
        case "signin":
          await signIn(email, password);
          return finish();
        case "signup":
          await signUp(email, password);
          return go("confirm");
        case "confirm":
          await confirmEmail(email, code.trim());
          return finish();
        case "forgot":
          await sendPasswordCode(email);
          return go("reset");
        case "reset":
          await resetPassword(email, code.trim(), password);
          await signIn(email, password);
          return finish();
      }
    });
  };

  const resend = (): void => {
    void run(async () => {
      await (mode === "reset" ? sendPasswordCode(email) : sendCode(email));
      setNotice("Sent. It can take a minute to arrive.");
    });
  };

  const needsEmail = mode === "signin" || mode === "signup" || mode === "forgot";
  const needsCode = mode === "confirm" || mode === "reset";
  const needsPassword = mode === "signin" || mode === "signup" || mode === "reset";
  const newPassword = mode !== "signin";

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
        aria-labelledby="account-title"
      >
        <div style={s.header}>
          <span id="account-title" style={s.heading}>
            {user ? "Account" : TEXT[mode].title}
          </span>
          <button style={s.closeBtn} onClick={onClose} aria-label="Close account">
            <X size={15} />
          </button>
        </div>

        <div style={s.body}>
          {user ? (
            <>
              <p style={s.text}>
                Signed in as <strong>{user.email}</strong>
              </p>
              {sync.status === "choose" ? (
                <>
                  <p style={s.text}>
                    This device has cards and lists from another account. Add them to this account,
                    or remove them from this device?
                  </p>
                  <button style={s.btn} onClick={() => sync.choose(true)}>
                    Add to this account
                  </button>
                  <button
                    style={{ ...s.btn, color: "var(--urgent)" }}
                    onClick={() => sync.choose(false)}
                  >
                    Remove from this device
                  </button>
                </>
              ) : (
                <p style={s.text} role="status">
                  {SYNC_TEXT[sync.status]}
                </p>
              )}
              <button style={s.btn} disabled={busy} onClick={() => void leave(false)}>
                Sign out
              </button>
              {sync.status !== "choose" && (
                <button style={s.btn} disabled={busy} onClick={() => void leave(true)}>
                  Sign out and clear this device
                </button>
              )}
            </>
          ) : (
            <>
              {(mode === "signin" || mode === "signup") && (
                <p style={s.text}>
                  Sync your cards and lists between devices. What is on this device is added to your
                  account.
                </p>
              )}
              <form style={s.form} onSubmit={submit}>
                {needsCode && (
                  <p style={s.text}>
                    Enter the code we sent to <strong>{email}</strong>.
                    {mode === "confirm" && " No code? You may already have an account."}
                  </p>
                )}
                {needsEmail && (
                  <label style={s.label}>
                    Email
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      style={s.input}
                    />
                  </label>
                )}
                {needsCode && (
                  <label style={s.label}>
                    Code
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      style={s.input}
                    />
                  </label>
                )}
                {needsPassword && (
                  <label style={s.label}>
                    {mode === "reset" ? "New password" : "Password"}
                    <input
                      type="password"
                      autoComplete={newPassword ? "new-password" : "current-password"}
                      minLength={newPassword ? MIN_PASSWORD : undefined}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={s.input}
                    />
                    {newPassword && <span style={s.hint}>At least {MIN_PASSWORD} characters</span>}
                  </label>
                )}
                <button type="submit" style={{ ...s.btn, ...s.primary }} disabled={busy}>
                  {TEXT[mode].submit}
                </button>
              </form>

              {(mode === "signin" || mode === "signup") && (
                <button style={s.btn} disabled={busy} onClick={() => void run(signInWithGoogle)}>
                  Continue with Google
                </button>
              )}

              <div style={s.links}>
                {mode === "signin" && (
                  <>
                    <button style={s.link} onClick={() => go("signup")}>
                      Create account
                    </button>
                    <button style={s.link} onClick={() => go("forgot")}>
                      Forgot password?
                    </button>
                  </>
                )}
                {needsCode && (
                  <button style={s.link} disabled={busy} onClick={resend}>
                    Send a new code
                  </button>
                )}
                {mode !== "signin" && (
                  <button style={s.link} onClick={() => go("signin")}>
                    Back to sign in
                  </button>
                )}
              </div>
            </>
          )}
          {error && (
            <p role="alert" style={s.error}>
              {error}
            </p>
          )}
          {notice && (
            <p role="status" style={s.text}>
              {notice}
            </p>
          )}
        </div>
      </div>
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
    width: 380,
    maxWidth: "95vw",
    maxHeight: "92vh",
    display: "flex",
    flexDirection: "column",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "7px 10px 7px 20px",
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
    width: 40,
    height: 40,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  body: {
    padding: "18px 20px",
    display: "flex",
    flexDirection: "column",
    gap: 14,
    overflowY: "auto",
  },
  form: { display: "flex", flexDirection: "column", gap: 14 },
  label: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    fontSize: 13,
    color: "var(--text)",
  },
  input: {
    background: "var(--elevated)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    padding: "0 10px",
    height: 40,
    color: "var(--text)",
    fontSize: 14,
  },
  btn: {
    background: "none",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius)",
    color: "var(--text)",
    minHeight: 40,
    padding: "0 12px",
    fontSize: 13,
    fontFamily: "'DM Mono', monospace",
    cursor: "pointer",
  },
  primary: {
    background: "var(--jade)",
    borderColor: "var(--jade)",
    color: "var(--on-jade)",
  },
  links: { display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  link: {
    background: "none",
    border: "none",
    color: "var(--jade-text)",
    minHeight: 40,
    padding: 0,
    fontSize: 13,
    cursor: "pointer",
  },
  text: { margin: 0, fontSize: 13, color: "var(--text)", lineHeight: 1.5 },
  hint: { fontSize: 12, color: "var(--muted)" },
  error: { margin: 0, fontSize: 13, color: "var(--urgent)" },
};
