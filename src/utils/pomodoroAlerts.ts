import type { PomodoroSettings } from "./pomodoroSettings";

/** Short two-tone beep via WebAudio, so no audio asset is needed. */
function beep(): void {
  try {
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.22 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.22 + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + i * 0.22);
      osc.stop(now + i * 0.22 + 0.22);
    });
    setTimeout(() => void ctx.close(), 800);
  } catch {
    // Audio is unavailable or blocked. The alert is best-effort.
  }
}

export async function requestNotifyPermission(): Promise<boolean> {
  if (typeof Notification === "undefined") return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

/** Fires the opt-in sound and browser notification for the end of a phase. */
export function alertPhaseEnd(
  endedPhase: "work" | "break",
  cardTitle: string,
  settings: PomodoroSettings,
): void {
  if (settings.sound) beep();
  if (
    settings.notify &&
    typeof Notification !== "undefined" &&
    Notification.permission === "granted"
  ) {
    const body =
      endedPhase === "work"
        ? `Time for a break. Nice work on "${cardTitle}".`
        : "Break over. Back to focus.";
    new Notification(endedPhase === "work" ? "Focus session complete" : "Break finished", { body });
  }
}
