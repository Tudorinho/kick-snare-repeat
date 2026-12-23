import { expect, test, type Page } from "@playwright/test";
import { glimpse, hear, listen, loudness } from "./sound";

const pad = (page: Page, drum: string, step: number) =>
  page.getByRole("button", { name: new RegExp(`^${drum}, step ${step}(,|$)`) });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.goto("./");
});

async function choose(page: Page, genre: string) {
  await page.getByRole("combobox", { name: "Start from" }).click();
  await page.getByRole("option", { name: new RegExp(`^${genre}( |$)`) }).click();
}

test("a first visit starts with 2000s pop", async ({ page }) => {
  await expect(page.getByRole("combobox", { name: "Start from" })).toHaveText("2000s pop");
  await expect(page.getByRole("slider", { name: "Tempo" })).toHaveValue("100");
});

test("a visitor hears a beat after two clicks", async ({ page }) => {
  await choose(page, "Trap");
  await button(page, "Play").click();
  await hear(page, 0.2);
});

test("pads take the chosen number of hits, and the same number clears them", async ({ page }) => {
  await button(page, "3 hits per step").click();
  await pad(page, "Kick", 2).click();
  await expect(pad(page, "Kick", 2)).toHaveAccessibleName("Kick, step 2, 3 hits");
  await expect(pad(page, "Kick", 2)).toHaveText("3");
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "true");
  await pad(page, "Kick", 2).click();
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "false");
});

test("a change is heard: a kick on a blank beat", async ({ page }) => {
  await choose(page, "Blank");
  await button(page, "Play").click();
  await page.waitForTimeout(300);
  expect(await loudness(page)).toBeLessThan(0.01);
  await pad(page, "Kick", 1).click();
  await hear(page, 0.2);
});

test("placing a hit while nothing plays lets it be heard once", async ({ page }) => {
  await choose(page, "Blank");
  await pad(page, "Snare", 1).click();
  await hear(page, 0.1);
});

test("dragging paints pads, and one Undo removes them", async ({ page }) => {
  await choose(page, "Blank");
  const from = (await pad(page, "Perc", 3).boundingBox())!;
  const to = (await pad(page, "Perc", 6).boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 5);
  await page.mouse.down();
  await page.mouse.move(to.x + 5, to.y + 5, { steps: 12 });
  await page.mouse.up();
  for (const step of [3, 4, 5, 6]) await expect(pad(page, "Perc", step)).toHaveAttribute("aria-pressed", "true");
  await button(page, "Undo").click();
  for (const step of [3, 4, 5, 6]) await expect(pad(page, "Perc", step)).toHaveAttribute("aria-pressed", "false");
});

test("pads can be reached and changed with the keyboard", async ({ page }) => {
  await pad(page, "Kick", 1).focus();
  await page.keyboard.press("ArrowRight");
  await expect(pad(page, "Kick", 2)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(pad(page, "Snare", 2)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(pad(page, "Snare", 2)).toHaveAttribute("aria-pressed", "true");
});

test("Space plays and stops, except on a control that uses it", async ({ page }) => {
  await expect(button(page, "Play")).toBeEnabled(); // a slow computer may not be listening yet
  await page.keyboard.press("Space");
  await expect(button(page, "Stop")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(button(page, "Play")).toBeVisible();
  await button(page, "Undo").focus();
  await page.keyboard.press("Space");
  await expect(button(page, "Play")).toBeVisible();
});

test("playing in order follows the parts, and choosing a part repeats it", async ({ page }) => {
  await page.getByRole("slider", { name: "Tempo" }).fill("180");
  await button(page, "Remove the last slot").click({ clickCount: 5 });
  await expect(page.getByRole("button", { name: /^Slot/ })).toHaveCount(3); // A A B
  await button(page, "Play").click();
  await glimpse(page, '[aria-label="Part B"][aria-pressed="true"]');
  await button(page, "Part C").click();
  await expect(button(page, "Play in order")).toHaveAttribute("aria-pressed", "false");
  await expect(button(page, "Part C")).toHaveAttribute("aria-pressed", "true");
});

test("the order has one to sixteen slots, and a slot changes its part", async ({ page }) => {
  const slots = page.getByRole("button", { name: /^Slot/ });
  await expect(slots).toHaveCount(8);
  await slots.first().click();
  await expect(slots.first()).toHaveAccessibleName("Slot 1, part B");
  await button(page, "Add a slot").click({ clickCount: 8 });
  await expect(slots).toHaveCount(16);
  await expect(button(page, "Add a slot")).toBeDisabled();
  await button(page, "Remove the last slot").click({ clickCount: 15 });
  await expect(slots).toHaveCount(1);
  await expect(button(page, "Remove the last slot")).toBeDisabled();
});

test("a part can be copied to another and cleared", async ({ page }) => {
  await button(page, "Part D").click();
  await button(page, "Clear part D").click();
  await expect(pad(page, "Kick", 1)).toHaveAttribute("aria-pressed", "false");
  await button(page, "Part A").click();
  await button(page, "Copy part A").click();
  await button(page, "Part D").click();
  await button(page, "Paste into part D").click();
  await expect(pad(page, "Kick", 1)).toHaveAttribute("aria-pressed", "true");
});

test("a new genre replaces the beat and one Undo brings it back", async ({ page }) => {
  await pad(page, "Kick", 2).click();
  await choose(page, "Blank");
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("combobox", { name: "Start from" })).toContainText("2000s pop");
});

test("the genre list works with the keyboard", async ({ page }) => {
  await page.getByRole("combobox", { name: "Start from" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Start from" })).toContainText("Blank");
  await expect(page.getByRole("listbox")).toBeHidden();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
  await expect(page.getByRole("combobox", { name: "Start from" })).toBeFocused();
});

test("everything fits in a window of 1440 by 800", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.evaluate(() => document.fonts.ready);
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]);
  expect(size[0]).toBeLessThanOrEqual(1440);
  expect(size[1]).toBeLessThanOrEqual(800);
});

test("the machine fills a wide window", async ({ page }) => {
  for (const [width, height] of [
    [1992, 998],
    [2560, 1300],
  ] as const) {
    await page.setViewportSize({ width, height });
    const machine = (await page.locator(".machine").boundingBox())!;
    expect(machine.width).toBeGreaterThan(width * 0.95);
    expect(machine.height).toBeGreaterThan(height * 0.9);
    // The two halves of the screen stay together.
    const genre = (await page.getByRole("region", { name: "Genre" }).boundingBox())!;
    const guide = (await page.locator(".lcd-guide").boundingBox())!;
    expect(guide.y - (genre.y + genre.height)).toBeLessThan(4);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(height);
  }
});
