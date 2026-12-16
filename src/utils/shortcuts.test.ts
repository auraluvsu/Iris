import { describe, expect, it } from "vitest";
import { SHORTCUTS, shortcutAction, type KeyInfo } from "./shortcuts";

const press = (key: string, over: Partial<KeyInfo> = {}): KeyInfo => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  target: { tagName: "BODY" },
  ...over,
});

describe("shortcutAction", () => {
  it("maps keys to actions", () => {
    expect(shortcutAction(press("f"))).toBe("focus");
    expect(shortcutAction(press("/"))).toBe("new-card");
    expect(shortcutAction(press("n"))).toBe("new-card");
    expect(shortcutAction(press("2"))).toBe("page-lists");
    expect(shortcutAction(press("?"))).toBe("help");
  });

  it("ignores case", () => {
    expect(shortcutAction(press("F"))).toBe("focus");
  });

  it("ignores unknown keys and non-character keys", () => {
    expect(shortcutAction(press("x"))).toBeNull();
    expect(shortcutAction(press("Enter"))).toBeNull();
  });

  it("ignores presses with modifiers so browser shortcuts still work", () => {
    expect(shortcutAction(press("f", { ctrlKey: true }))).toBeNull();
    expect(shortcutAction(press("f", { metaKey: true }))).toBeNull();
    expect(shortcutAction(press("f", { altKey: true }))).toBeNull();
  });

  it("ignores typing in form fields and editable elements", () => {
    expect(shortcutAction(press("f", { target: { tagName: "INPUT" } }))).toBeNull();
    expect(shortcutAction(press("f", { target: { tagName: "textarea" } }))).toBeNull();
    expect(
      shortcutAction(press("f", { target: { tagName: "DIV", isContentEditable: true } })),
    ).toBeNull();
  });

  it("has no key bound to two actions", () => {
    const keys = SHORTCUTS.flatMap((s) => s.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
