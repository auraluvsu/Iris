import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CardModal from "./CardModal";
import { makeCard, renderWithPomodoro } from "../test/render";

function setup(props: Partial<React.ComponentProps<typeof CardModal>> = {}) {
  const onSave = vi.fn();
  const onClose = vi.fn();
  const onArchive = vi.fn();
  const user = userEvent.setup();
  renderWithPomodoro(
    <CardModal onSave={onSave} onClose={onClose} onArchive={onArchive} {...props} />,
  );
  return { onSave, onClose, onArchive, user };
}

describe("CardModal", () => {
  beforeEach(() => {
    vi.spyOn(window, "alert").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("is an accessible dialog with focus on the title", () => {
    setup();
    expect(screen.getByRole("dialog", { name: "New card" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Card title")).toHaveFocus();
  });

  it("refuses to save without a title", async () => {
    const { user, onSave, onClose } = setup();
    await user.click(screen.getByRole("button", { name: "Add card" }));
    expect(window.alert).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("saves a new card with the entered fields", async () => {
    const { user, onSave, onClose } = setup({ card: { stage: "inprogress" } });
    await user.type(screen.getByPlaceholderText("Card title"), "  Ship it  ");
    await user.click(screen.getByRole("button", { name: "Urgent" }));
    await user.click(screen.getByRole("button", { name: "Weekly" }));
    await user.type(screen.getByPlaceholderText("Add a tag and press Enter"), "#Work{Enter}");
    await user.click(screen.getByRole("button", { name: "Add card" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      title: "Ship it",
      status: "urgent",
      stage: "inprogress",
      repeat: "weekly",
      tags: ["work"],
    });
    expect(onSave.mock.calls[0][0].id).toBeTruthy();
    expect(onClose).toHaveBeenCalled();
  });

  it("keeps a half-typed tag when saving", async () => {
    const { user, onSave } = setup();
    await user.type(screen.getByPlaceholderText("Card title"), "T");
    await user.type(screen.getByPlaceholderText("Add a tag and press Enter"), "pending");
    await user.click(screen.getByRole("button", { name: "Add card" }));
    expect(onSave.mock.calls[0][0].tags).toEqual(["pending"]);
  });

  it("adds and removes tags without duplicates", async () => {
    const { user } = setup();
    const input = screen.getByPlaceholderText("Add a tag and press Enter");
    await user.type(input, "a{Enter}A{Enter}b,");
    expect(screen.getByRole("button", { name: "Remove tag a" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Remove tag/ })).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Remove tag a" }));
    expect(screen.queryByRole("button", { name: "Remove tag a" })).toBeNull();
  });

  it("preloads an existing card and keeps its id on save", async () => {
    const card = makeCard({
      id: "keep-me",
      title: "Old title",
      tags: ["x"],
      dueDate: "2026-06-10",
    });
    const { user, onSave } = setup({ card });
    expect(screen.getByRole("dialog", { name: "Edit card" })).toBeInTheDocument();
    const title = screen.getByPlaceholderText("Card title");
    expect(title).toHaveValue("Old title");
    await user.clear(title);
    await user.type(title, "New title");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSave.mock.calls[0][0]).toMatchObject({
      id: "keep-me",
      title: "New title",
      tags: ["x"],
    });
  });

  it("adds subcards and toggles them", async () => {
    const { user, onSave } = setup();
    await user.type(screen.getByPlaceholderText("Card title"), "T");
    await user.type(screen.getByPlaceholderText("Add subcard…"), "Step one{Enter}");
    const sub = screen.getByRole("checkbox", { name: "Step one" });
    expect(sub).not.toBeChecked();
    await user.click(sub);
    expect(sub).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Add card" }));
    expect(onSave.mock.calls[0][0].subcards).toEqual([
      expect.objectContaining({ title: "Step one", done: true }),
    ]);
  });

  it("archives an existing card and closes", async () => {
    const { user, onArchive, onClose } = setup({ card: makeCard({ id: "z" }) });
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Archive" }));
    expect(onArchive).toHaveBeenCalledWith("z");
    expect(onClose).toHaveBeenCalled();
  });

  it("closes on Escape", async () => {
    const { user, onClose } = setup();
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("falls back to the URL as the title when the link title lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const { user, onSave } = setup();
    await user.type(screen.getByPlaceholderText("Card title"), "T");
    await user.type(screen.getByPlaceholderText(/paste url/i), "example.com{Enter}");
    expect(await screen.findByText("https://example.com")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add card" }));
    expect(onSave.mock.calls[0][0].links[0]).toMatchObject({
      url: "https://example.com",
      title: "https://example.com",
    });
    vi.unstubAllGlobals();
  });
});
