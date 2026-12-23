import { expect, test, type Page } from "@playwright/test";
import { listen, loudness } from "./sound";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const pad = (page: Page, drum: string, step: number) =>
  page.getByRole("button", { name: new RegExp(`^${drum}, step ${step}(,|$)`) });

async function choose(page: Page, genre: string) {
  await page.getByRole("combobox", { name: "Start from" }).click();
  await page.getByRole("option", { name: new RegExp(`^${genre}( |$)`) }).click();
}

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.goto("./");
});

test("the list has ten genres and a blank start", async ({ page }) => {
  await page.getByRole("combobox", { name: "Start from" }).click();
  await expect(page.getByRole("option")).toHaveCount(11);
});

test("Show me plays the example of the genre, and the beat comes back unchanged", async ({ page }) => {
  await choose(page, "House");
  await button(page, "Part C").click();
  await pad(page, "Kick", 2).click();

  await button(page, "Show me: Four kicks, evenly spaced").click();
  await expect(page.getByText("Showing the example")).toBeVisible();
  await expect(button(page, "Part A")).toHaveAttribute("aria-pressed", "true");
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "false");
  await expect(pad(page, "Kick", 5)).toHaveAttribute("data-lit", "true");
  await expect(pad(page, "Hi-hat", 3)).not.toHaveAttribute("data-lit");
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.2);

  await pad(page, "Kick", 3).click();
  await expect(page.getByRole("status")).toContainText("Go back to your beat to change it");
  await expect(pad(page, "Kick", 3)).toHaveAttribute("aria-pressed", "false");

  await button(page, "Back to my beat").click();
  await expect(button(page, "Part C")).toHaveAttribute("aria-pressed", "true");
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Play")).toBeVisible();
});

test("only the instruments of the tip are heard", async ({ page }) => {
  await choose(page, "Reggaeton");
  await button(page, "Show me: Double the first snare").click();
  await expect(pad(page, "Snare", 4)).toHaveAttribute("data-lit", "true");
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.1);
});

test("a beat that was playing carries on after the example", async ({ page }) => {
  await button(page, "Play").click();
  await button(page, /^Show me: The snare/).click();
  await button(page, "Back to my beat").click();
  await expect(button(page, "Stop")).toBeVisible();
  await expect(page.locator(".pad[data-now]").first()).toBeVisible();
});

test("a tip about notes brings its lane into view", async ({ page }) => {
  await choose(page, "Afrobeats");
  await expect(button(page, "Bass")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Show me: Colour the chords").click();
  await expect(button(page, "Keys")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".note[data-lit]").first()).toBeVisible();
});

test("choosing a genre ends the example", async ({ page }) => {
  await button(page, /^Show me: The snare/).click();
  await choose(page, "Lo-fi");
  await expect(page.getByText("Showing the example")).toBeHidden();
  await expect(button(page, "Play")).toBeVisible();
});

test("About lists the sources of every genre", async ({ page }) => {
  await button(page, "About").click();
  const about = page.getByRole("dialog", { name: "About" });
  await expect(about.getByRole("heading", { level: 4 })).toHaveCount(10);
  await expect(about.getByRole("link", { name: /UK drill/ }).first()).toHaveAttribute("href", /wikipedia/);
  await expect(about).toContainText("silent switch");
  await page.keyboard.press("Escape");
  await expect(about).toBeHidden();
});
