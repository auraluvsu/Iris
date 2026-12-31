import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Card } from "../types";
import { makeCard } from "../test/render";
import { fetchUser } from "./auth";
import { clearDevice, hasLocalChanges, heldByAnother, syncOnce, takeOver } from "./sync";
import type { SyncRow } from "./syncData";
import { diff, type Snapshot } from "./syncMerge";
import * as remote from "./syncRemote";

vi.mock("./auth", () => ({ fetchUser: vi.fn() }));
vi.mock("./syncRemote", () => ({ pull: vi.fn(), push: vi.fn() }));

/** Stands in for the records table of one account. */
let server: Map<string, SyncRow>;
/** localStorage of the devices that are not in use right now. */
let parked: Record<string, Record<string, string>>;
let current: string;

function switchTo(device: string): void {
  parked[current] = { ...localStorage };
  localStorage.clear();
  Object.entries(parked[device] ?? {}).forEach(([k, v]) => localStorage.setItem(k, v));
  current = device;
}

const put = (key: string, value: unknown): void => localStorage.setItem(key, JSON.stringify(value));
const get = (key: string): Card[] => JSON.parse(localStorage.getItem(key) ?? "[]");
const titles = (key = "cards"): string[] => get(key).map((c) => c.title);
const card = (id: string, title = id): Card => makeCard({ id, title });

beforeEach(() => {
  server = new Map();
  parked = {};
  current = "laptop";
  vi.mocked(fetchUser).mockResolvedValue({ id: "me", email: "me@example.com" });
  vi.mocked(remote.pull).mockImplementation(async () => structuredClone([...server.values()]));
  vi.mocked(remote.push).mockImplementation(async (from: Snapshot, to: Snapshot) => {
    const { upserts, deletes } = diff(from, to);
    for (const key of upserts) {
      const [kind, id] = key.split("/");
      server.set(key, { kind, id, data: JSON.parse(JSON.stringify(to.get(key))) });
    }
    deletes.forEach((key) => server.delete(key));
  });
});

/** Both devices start with cards a, b and c. */
async function twoDevices(): Promise<void> {
  put("cards", [card("a"), card("b"), card("c")]);
  await syncOnce("me");
  switchTo("phone");
  await syncOnce("me");
  expect(titles()).toEqual(["a", "b", "c"]);
}

describe("syncOnce", () => {
  it("copies cards, archive, lists, sessions and settings to a new device", async () => {
    put("cards", [card("b"), card("a")]);
    put("archived", [{ ...card("z"), archivedAt: "2026-01-01T00:00:00.000Z" }]);
    put("lists", [{ id: "l", name: "Shop", type: "bullet", items: [] }]);
    put("pomodoroSessions", { a: 3 });
    put("pomodoroSettings", { workMins: 40 });
    await syncOnce("me");
    switchTo("phone");
    await syncOnce("me");
    expect(titles()).toEqual(["b", "a"]);
    expect(titles("archived")).toEqual(["z"]);
    expect(get("lists")).toMatchObject([{ name: "Shop" }]);
    expect(get("pomodoroSessions")).toEqual({ a: 3 });
    expect(get("pomodoroSettings")).toMatchObject({ workMins: 40 });
  });

  it("merges different changes made on two devices", async () => {
    await twoDevices();
    put("cards", [card("a", "a from phone"), card("b"), card("c"), card("d")]);
    switchTo("laptop");
    put("cards", [card("c"), card("a")]); // reordered, b deleted
    await syncOnce("me");
    switchTo("phone");
    await syncOnce("me");
    switchTo("laptop");
    await syncOnce("me");
    expect(titles().sort()).toEqual(["a from phone", "c", "d"]);
    const laptop = titles();
    switchTo("phone");
    await syncOnce("me");
    expect(titles()).toEqual(laptop);
  });

  it("moves a card to the archive instead of copying it", async () => {
    await twoDevices();
    put("cards", [card("a"), card("b")]);
    put("archived", [{ ...card("c"), archivedAt: "2026-01-01T00:00:00.000Z" }]);
    await syncOnce("me");
    switchTo("laptop");
    await syncOnce("me");
    expect(titles()).toEqual(["a", "b"]);
    expect(titles("archived")).toEqual(["c"]);
  });

  it("settles: a second sync sends nothing", async () => {
    await twoDevices();
    expect(hasLocalChanges()).toBe(false);
    const before = JSON.stringify([...server]);
    await syncOnce("me");
    expect(JSON.stringify([...server])).toBe(before);
  });

  it.each([
    ["corrupt", () => localStorage.setItem("cards", "{oops")],
    ["missing", () => localStorage.removeItem("cards")],
  ])("restores cards when local storage is %s, and deletes nothing", async (_name, damage) => {
    await twoDevices();
    damage();
    await syncOnce("me");
    expect(titles()).toEqual(["a", "b", "c"]);
    expect(server.has("card/a")).toBe(true);
  });

  it("does not delete anything when this browser is full", async () => {
    put("cards", [card("a")]);
    await syncOnce("me");
    switchTo("phone");
    const real = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key,
      value,
    ) {
      if (key === "cards") throw new DOMException("full", "QuotaExceededError");
      real.call(this, key, value);
    });
    await expect(syncOnce("me")).rejects.toThrow(/storage space/);
    full.mockRestore();
    await syncOnce("me");
    expect(titles()).toEqual(["a"]);
    expect(server.has("card/a")).toBe(true);
  });

  it("keeps changes when the upload fails, and sends them next time", async () => {
    await twoDevices();
    put("cards", [card("a"), card("b", "edited")]); // c deleted
    vi.mocked(remote.push).mockRejectedValueOnce(new Error("offline"));
    await expect(syncOnce("me")).rejects.toThrow("offline");
    expect(titles()).toEqual(["a", "edited"]);
    expect(hasLocalChanges()).toBe(true);
    await syncOnce("me");
    expect(server.has("card/c")).toBe(false);
    switchTo("laptop");
    await syncOnce("me");
    expect(titles()).toEqual(["a", "edited"]);
  });

  it("keeps an edit made while uploading", async () => {
    put("cards", [card("a")]);
    const upload = vi.mocked(remote.push).getMockImplementation();
    vi.mocked(remote.push).mockImplementationOnce(async (from, to) => {
      put("cards", [card("a", "typed during sync")]);
      await upload?.(from, to);
    });
    await syncOnce("me");
    expect(hasLocalChanges()).toBe(true);
    await syncOnce("me");
    expect(titles()).toEqual(["typed during sync"]);
  });

  it("leaves rows from a newer version alone", async () => {
    server.set("setting/new", { kind: "setting", id: "new", data: { x: 1 } });
    put("cards", [card("a")]);
    await syncOnce("me");
    expect(server.has("setting/new")).toBe(true);
  });
});

describe("switching accounts", () => {
  it("does nothing when the session is for someone else", async () => {
    put("cards", [card("a")]);
    await expect(syncOnce("other")).rejects.toThrow(/someone else/);
    expect(server.size).toBe(0);
  });

  it("refuses to mix accounts until told how", async () => {
    put("cards", [card("mine")]);
    await syncOnce("me");
    server = new Map([
      ["card/theirs", { kind: "card", id: "theirs", data: { card: card("theirs") } }],
    ]);
    vi.mocked(fetchUser).mockResolvedValue({ id: "you", email: "you@example.com" });
    expect(heldByAnother("you")).toBe(true);
    await expect(syncOnce("you")).rejects.toThrow(/another account/);
    expect(server.has("card/mine")).toBe(false);

    takeOver("you", false);
    await syncOnce("you");
    expect(titles()).toEqual(["theirs"]);
    expect(server.has("card/mine")).toBe(false);
  });

  it("clears the device without touching the account", async () => {
    await twoDevices();
    clearDevice();
    expect(titles()).toEqual([]);
    expect(server.has("card/a")).toBe(true);
    await syncOnce("me");
    expect(titles()).toEqual(["a", "b", "c"]);
  });
});
