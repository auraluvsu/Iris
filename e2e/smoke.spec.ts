import { expect, test } from "@playwright/test";

test("create a card, then archive it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /new card/i }).click();
  await page.getByPlaceholder("Card title").fill("Smoke test card");
  await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).click();
  await expect(page.getByText("Smoke test card", { exact: true })).toBeVisible();

  await page.getByText("Smoke test card", { exact: true }).click();
  await page.locator(".modal-enter").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Smoke test card", { exact: true })).toHaveCount(0);
});

test("undo brings back an archived card", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /new card/i }).click();
  await page.getByPlaceholder("Card title").fill("Undo me");
  await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).click();

  await page.getByText("Undo me").click();
  await page.locator(".modal-enter").getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Undo me", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Undo me", { exact: true })).toBeVisible();
});

test("search narrows the board", async ({ page }) => {
  await page.goto("/");
  for (const title of ["Alpha task", "Beta task"]) {
    await page.getByRole("button", { name: /new card/i }).click();
    await page.getByPlaceholder("Card title").fill(title);
    await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).click();
  }
  await page.getByLabel("Search cards").fill("alpha");
  await expect(page.getByText("Alpha task", { exact: true })).toBeVisible();
  await expect(page.getByText("Beta task", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("Beta task", { exact: true })).toBeVisible();
});

test("completing a recurring card creates the next one", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /new card/i }).click();
  await page.getByPlaceholder("Card title").fill("Weekly chore");
  await page.locator(".modal-enter").getByRole("button", { name: "Weekly" }).click();
  await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).click();

  // Edit the card and set its stage to Done.
  await page.getByText("Weekly chore", { exact: true }).click();
  await page.locator(".modal-enter").getByRole("button", { name: "Done", exact: true }).click();
  await page.locator(".modal-enter").getByRole("button", { name: "Save changes" }).click();

  await expect(page.getByText("Weekly chore", { exact: true })).toHaveCount(2);
});

test("a list item can become a card", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Lists" }).click();
  await page.getByTitle("New list").click();
  await page.getByPlaceholder("List name…").fill("Errands");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await page.getByPlaceholder("Add item…").fill("Post letter");
  await page.getByPlaceholder("Add item…").press("Enter");

  await page.getByText("Post letter", { exact: true }).hover();
  await page.getByRole("button", { name: "Create card from item" }).click();

  await page.getByRole("button", { name: "Cards" }).click();
  await expect(page.getByText("Post letter", { exact: true })).toBeVisible();
});

test("a card with a due date shows on the calendar and can be reopened", async ({ page }) => {
  await page.goto("/");
  const now = new Date();
  const due = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-15`;

  await page.getByRole("button", { name: /new card/i }).click();
  await page.getByPlaceholder("Card title").fill("Dated card");
  await page.locator('input[type="date"]').fill(due);
  await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).click();

  await page.getByRole("button", { name: "Calendar" }).click();
  await page.getByRole("button", { name: "Dated card" }).click();
  await expect(page.getByPlaceholder("Card title")).toHaveValue("Dated card");
});

test("theme choice applies and survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("radio", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("keyboard shortcuts navigate and open dialogs", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("2");
  await expect(page.getByText("No lists yet. Create one.")).toBeVisible();
  await page.keyboard.press("3");
  await expect(page.getByRole("grid", { name: "Cards by due date" })).toBeVisible();

  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.keyboard.press("s");
  await expect(page.getByLabel("Search cards")).toBeFocused();

  // Typing in the search box must not trigger shortcuts.
  await page.keyboard.type("f2");
  await expect(page.getByLabel("Search cards")).toHaveValue("f2");
});

test("a card can be moved and edited with the keyboard only", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /new card/i }).click();
  await page.getByPlaceholder("Card title").fill("Keyboard card");
  await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).click();

  const stage = (): Promise<string> =>
    page.evaluate(() => JSON.parse(localStorage.getItem("cards") ?? "[]")[0].stage);
  expect(await stage()).toBe("todo");

  const chip = page.locator('[aria-roledescription="sortable"]', { hasText: "Keyboard card" });
  await chip.focus();
  // dnd-kit attaches its key listeners a tick after pickup, so pause between presses like a person would.
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
  await expect.poll(stage).toBe("inprogress");

  await chip.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByPlaceholder("Card title")).toHaveValue("Keyboard card");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
