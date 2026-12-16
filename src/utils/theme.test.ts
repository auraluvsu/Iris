import { describe, expect, it } from "vitest";
import { applyTheme, loadTheme, resolveTheme, setTheme } from "./theme";

describe("theme", () => {
  it("defaults to dark and ignores junk", () => {
    expect(loadTheme()).toBe("dark");
    localStorage.setItem("theme", '"neon"');
    expect(loadTheme()).toBe("dark");
  });

  it("resolves system from the OS preference", () => {
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
  });

  it("sets data-theme on the document and persists the choice", () => {
    setTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(loadTheme()).toBe("light");
    applyTheme("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});
