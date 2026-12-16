import { expect, test, type Page } from "@playwright/test";

async function addCard(page: Page, title: string): Promise<void> {
  await page.getByRole("button", { name: "New card" }).click();
  await page.getByPlaceholder("Card title").fill(title);
  await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).click();
}

async function hasHorizontalScroll(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
}

test("every page fits the screen without sideways scrolling", async ({ page }) => {
  await page.goto("/");
  for (const name of ["Cards", "Lists", "Calendar"]) {
    await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name }).click();
    expect(await hasHorizontalScroll(page), `${name} scrolls sideways`).toBe(false);
  }
});

test("the bottom bar switches pages and marks the current one", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Pages" });
  await expect(nav.getByRole("button", { name: "Cards" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("button", { name: "Calendar" }).click();
  await expect(nav.getByRole("button", { name: "Calendar" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("region", { name: "Selected day" })).toBeVisible();
});

test("stage tabs show one column at a time", async ({ page }) => {
  await page.goto("/");
  await addCard(page, "Phone card");
  await expect(page.getByText("Phone card", { exact: true })).toBeVisible();

  await page.getByRole("tab", { name: /Done/ }).click();
  await expect(page.getByText("Phone card", { exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: /To start/ }).click();
  await expect(page.getByText("Phone card", { exact: true })).toBeVisible();
});

test("the card menu moves a card to another stage", async ({ page }) => {
  await page.goto("/");
  await addCard(page, "Move me");
  await page.getByRole("button", { name: "Actions for Move me", exact: true }).tap();
  await page.getByRole("button", { name: "Move to Working On" }).tap();

  await expect(page.getByText("Move me", { exact: true })).toHaveCount(0);
  await page.getByRole("tab", { name: /Working/ }).tap();
  await expect(page.getByText("Move me", { exact: true })).toBeVisible();
});

test("the card menu deletes a card, and undo restores it", async ({ page }) => {
  await page.goto("/");
  await addCard(page, "Short lived");
  await page.getByRole("button", { name: "Actions for Short lived", exact: true }).tap();
  await page.getByRole("button", { name: "Delete", exact: true }).tap();
  await expect(page.getByText("Short lived", { exact: true })).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).tap();
  await expect(page.getByText("Short lived", { exact: true })).toBeVisible();
});

test("filters are tucked behind a toggle", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("group", { name: "Priority" })).toHaveCount(0);
  await page.getByRole("button", { name: "Filters" }).tap();
  await expect(page.getByRole("group", { name: "Priority" })).toBeVisible();
});

test("dialogs fit inside the screen", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New card" }).click();
  const viewport = page.viewportSize()!;
  const dialog = page.locator(".modal-enter");
  // The dialog slides in, so wait for it to settle before measuring.
  await expect
    .poll(async () => {
      const box = await dialog.boundingBox();
      return box ? Math.round(box.y + box.height) : -1;
    })
    .toBeLessThanOrEqual(viewport.height);
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  // The save button must be reachable, not pushed off-screen.
  await expect(
    page.locator(".modal-enter").getByRole("button", { name: "Add card" }),
  ).toBeInViewport();
});

test("the calendar agenda follows the picked day and adds a dated card", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Pages" })
    .getByRole("button", { name: "Calendar" })
    .tap();
  await page
    .getByRole("button", { name: /^\d+ \w+ \d{4}, 0 cards$/ })
    .first()
    .tap();
  await expect(page.getByText("Nothing due this day.")).toBeVisible();

  await page.getByRole("button", { name: "Add card" }).tap();
  await page.getByPlaceholder("Card title").fill("Dated on phone");
  await page.locator(".modal-enter").getByRole("button", { name: "Add card" }).tap();
  await expect(
    page
      .getByRole("region", { name: "Selected day" })
      .getByRole("button", { name: "Dated on phone" }),
  ).toBeVisible();
});

test("list item actions are visible without hovering", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Pages" })
    .getByRole("button", { name: "Lists" })
    .tap();
  await page.getByRole("button", { name: "New list" }).tap();
  await page.getByPlaceholder("List name…").fill("Errands");
  await page.getByRole("button", { name: "Create" }).tap();
  await page.getByPlaceholder("Add item…").fill("Post letter");
  await page.getByPlaceholder("Add item…").press("Enter");
  await expect(page.getByRole("button", { name: "Delete item" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rename item" })).toBeVisible();
});
