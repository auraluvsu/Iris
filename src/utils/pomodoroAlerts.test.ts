import { afterEach, describe, expect, it, vi } from "vitest";
import { alertPhaseEnd } from "./pomodoroAlerts";
import { DEFAULT_SETTINGS } from "./pomodoroSettings";

describe("alertPhaseEnd", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does nothing when both alerts are off", () => {
    const ctor = vi.fn();
    vi.stubGlobal("Notification", Object.assign(ctor, { permission: "granted" }));
    alertPhaseEnd("work", "Card", DEFAULT_SETTINGS);
    expect(ctor).not.toHaveBeenCalled();
  });

  it("notifies when enabled and permitted", () => {
    const ctor = vi.fn();
    vi.stubGlobal("Notification", Object.assign(ctor, { permission: "granted" }));
    alertPhaseEnd("work", "Card", { ...DEFAULT_SETTINGS, notify: true });
    expect(ctor).toHaveBeenCalledTimes(1);
    expect(ctor.mock.calls[0][0]).toBe("Focus session complete");
  });

  it("does not notify without permission", () => {
    const ctor = vi.fn();
    vi.stubGlobal("Notification", Object.assign(ctor, { permission: "denied" }));
    alertPhaseEnd("break", "Card", { ...DEFAULT_SETTINGS, notify: true });
    expect(ctor).not.toHaveBeenCalled();
  });
});
