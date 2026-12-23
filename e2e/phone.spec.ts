import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const pad = (page: Page, drum: string, step: number) =>
  page.getByRole("button", { name: new RegExp(`^${drum}, step ${step}(,|$)`) });
const notes = (page: Page) => page.locator(".note");

test.beforeEach(({ page }) => page.goto("./").then(() => undefined));

async function chooseBlank(page: Page) {
  await page.getByRole("combobox", { name: "Start from" }).tap();
  await page.getByRole("option", { name: "Blank" }).tap();
}

test("the sections follow the order they are needed in", async ({ page }) => {
  const top = async (name: string) => (await page.getByRole("region", { name, exact: true }).boundingBox())!.y;
  const tops = [];
  for (const name of ["Genre", "Drums", "Bass and keys", "Parts", "Controls", "How 2000s pop works"])
    tops.push(await top(name));
  expect(tops).toEqual(tops.toSorted((a, b) => a - b));
});

test("nothing sticks out sideways, and pads are big enough for a finger", async ({ page }) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  const box = (await pad(page, "Kick", 1).boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(40);
  expect(box.width).toBeGreaterThanOrEqual(34);
});

test("Play stays in reach at the end of the page", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(button(page, "Play")).toBeInViewport({ ratio: 1 });
  await button(page, "Play").tap();
  await expect(button(page, "Stop")).toBeVisible();
});

test("a tap changes a pad, but a finger that starts to scroll does not", async ({ page }) => {
  await pad(page, "Snare", 2).dispatchEvent("pointerdown", { pointerType: "touch", button: 0, bubbles: true });
  await pad(page, "Snare", 3).dispatchEvent("pointerover", { pointerType: "touch", bubbles: true });
  await expect(pad(page, "Snare", 2)).toHaveAttribute("aria-pressed", "false");
  await expect(pad(page, "Snare", 3)).toHaveAttribute("aria-pressed", "false");
  await pad(page, "Snare", 2).tap();
  await expect(pad(page, "Snare", 2)).toHaveAttribute("aria-pressed", "true");
});

test("half of the bar is shown at a time", async ({ page }) => {
  await expect(button(page, "Steps 1–8")).toHaveAttribute("aria-pressed", "true");
  const inView = () =>
    page.evaluate(() => {
      const frame = document.querySelector(".roll-frame")!.getBoundingClientRect();
      const grid = document.querySelector(".roll")!.getBoundingClientRect();
      return Math.round(((frame.left - grid.left) / grid.width) * 16);
    });
  expect(await inView()).toBe(0);
  await button(page, "Steps 9–16").tap();
  expect(await inView()).toBe(8);
});

test("a tap adds a note, and buttons change its length or remove it", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "Playwright's taps in Firefox do not say that they come from a finger");
  await chooseBlank(page);
  await page.locator(".roll-frame").scrollIntoViewIfNeeded();
  const box = (await page.locator(".roll-frame").boundingBox())!;
  await page.touchscreen.tap(box.x + box.width * 0.3, box.y + box.height * 0.5);
  await expect(notes(page)).toHaveAttribute("data-length", "2");
  await button(page, "Longer").tap();
  await expect(notes(page)).toHaveAttribute("data-length", "3");
  await button(page, "Shorter").tap();
  await button(page, "Shorter").tap();
  await expect(notes(page)).toHaveAttribute("data-length", "1");
  await expect(button(page, "Shorter")).toBeDisabled();
  await button(page, "Remove").tap();
  await expect(notes(page)).toHaveCount(0);
});
