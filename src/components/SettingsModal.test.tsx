import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SettingsModal from "./SettingsModal";
import { makeCard, renderWithPomodoro } from "../test/render";

const exportFile = (data: object, name = "export.json"): File =>
  new File([JSON.stringify(data)], name, { type: "application/json" });

describe("SettingsModal", () => {
  const reload = vi.fn();

  beforeEach(() => {
    reload.mockClear();
    vi.stubGlobal("location", { ...window.location, reload });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("changes and persists pomodoro settings", async () => {
    const user = userEvent.setup();
    renderWithPomodoro(<SettingsModal onClose={vi.fn()} />);
    const work = screen.getByLabelText("Work (minutes)");
    await user.clear(work);
    await user.type(work, "40");
    expect(JSON.parse(localStorage.getItem("pomodoroSettings") ?? "{}").workMins).toBe(40);

    await user.click(screen.getByLabelText("Play a sound when a phase ends"));
    expect(JSON.parse(localStorage.getItem("pomodoroSettings") ?? "{}").sound).toBe(true);
  });

  it("lets the number field be cleared and settles on a valid value when left", async () => {
    const user = userEvent.setup();
    renderWithPomodoro(<SettingsModal onClose={vi.fn()} />);
    const work = screen.getByLabelText("Work (minutes)");
    await user.clear(work);
    expect(work).toHaveValue(null); // empty while typing
    await user.type(work, "0");
    await user.tab(); // leave the field
    expect(work).toHaveValue(1); // clamped to the minimum
    expect(JSON.parse(localStorage.getItem("pomodoroSettings") ?? "{}").workMins).toBe(1);
  });

  it("switches the theme and remembers it", async () => {
    const user = userEvent.setup();
    renderWithPomodoro(<SettingsModal onClose={vi.fn()} />);
    expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Light" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("theme")).toBe('"light"');
    expect(screen.getByRole("radio", { name: "Light" })).toBeChecked();
  });

  it("rejects a file that is not an export and leaves data alone", async () => {
    localStorage.setItem("cards", JSON.stringify([makeCard({ id: "keep" })]));
    renderWithPomodoro(<SettingsModal onClose={vi.fn()} />);
    const input = screen.getByLabelText("Import JSON file");
    fireEvent.change(input, { target: { files: [new File(["nope"], "x.json")] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("not valid JSON");
    expect(JSON.parse(localStorage.getItem("cards") ?? "[]")).toHaveLength(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it("asks before importing, then merges and reloads", async () => {
    const user = userEvent.setup();
    localStorage.setItem("cards", JSON.stringify([makeCard({ id: "mine", title: "Mine" })]));
    renderWithPomodoro(<SettingsModal onClose={vi.fn()} />);
    await user.upload(
      screen.getByLabelText("Import JSON file"),
      exportFile({
        version: 1,
        cards: [makeCard({ id: "theirs", title: "Theirs" })],
        archived: [],
        lists: [],
      }),
    );
    expect(await screen.findByText(/Found 1 cards, 0 archived, 0 lists/)).toBeInTheDocument();
    // Nothing is written until the user chooses.
    expect(JSON.parse(localStorage.getItem("cards") ?? "[]")).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Merge" }));
    const ids = JSON.parse(localStorage.getItem("cards") ?? "[]").map((c: { id: string }) => c.id);
    expect(ids).toEqual(["mine", "theirs"]);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("replaces existing data when asked", async () => {
    const user = userEvent.setup();
    localStorage.setItem("cards", JSON.stringify([makeCard({ id: "mine" })]));
    renderWithPomodoro(<SettingsModal onClose={vi.fn()} />);
    await user.upload(
      screen.getByLabelText("Import JSON file"),
      exportFile({ cards: [makeCard({ id: "theirs" })] }),
    );
    await user.click(await screen.findByRole("button", { name: "Replace" }));
    const ids = JSON.parse(localStorage.getItem("cards") ?? "[]").map((c: { id: string }) => c.id);
    expect(ids).toEqual(["theirs"]);
  });

  it("can cancel a pending import", async () => {
    const user = userEvent.setup();
    renderWithPomodoro(<SettingsModal onClose={vi.fn()} />);
    await user.upload(screen.getByLabelText("Import JSON file"), exportFile({ cards: [] }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("button", { name: "Merge" })).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });

  it("closes with Escape and the close button", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderWithPomodoro(<SettingsModal onClose={onClose} />);
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Close settings" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
