import { expect, test, type Page } from "@playwright/test";
import { listen, loudness } from "./sound";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const grid = (page: Page) => page.getByRole("application", { name: /notes/i });
const notes = (page: Page) => grid(page).locator(".note");

async function choose(page: Page, menu: string, option: string) {
  await page.getByRole("combobox", { name: menu }).click();
  await page.getByRole("option", { name: new RegExp(`^${option}( |$)`) }).click();
}

/** The middle of a cell. Row 0 is the lowest note. */
async function cell(page: Page, step: number, row: number, rows = 15) {
  await grid(page).scrollIntoViewIfNeeded();
  const box = (await grid(page).boundingBox())!;
  return { x: box.x + ((step + 0.4) / 16) * box.width, y: box.y + box.height - ((row + 0.5) / rows) * box.height };
}
async function press(page: Page, step: number, row: number) {
  const { x, y } = await cell(page, step, row);
  await page.mouse.click(x, y);
}

test.beforeEach(async ({ page }) => {
  await listen(page);
  await page.goto("./");
  await choose(page, "Start from", "Blank");
});

test("a click adds a note of two steps, heard at once, and a click removes it", async ({ page }) => {
  await press(page, 4, 7);
  await expect(notes(page)).toHaveCount(1);
  await expect(notes(page)).toHaveAttribute("data-length", "2");
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.1);
  await press(page, 5, 7);
  await expect(notes(page)).toHaveCount(0);
});

test("dragging the end of a note changes its length, as one step of undo", async ({ page }) => {
  await press(page, 2, 3);
  const box = (await notes(page).boundingBox())!;
  await page.mouse.move(box.x + box.width - 3, box.y + box.height / 2);
  await page.mouse.down();
  const end = await cell(page, 8, 3);
  await page.mouse.move(end.x, end.y, { steps: 10 });
  await page.mouse.up();
  await expect(notes(page)).toHaveAttribute("data-length", "7");
  await button(page, "Undo").first().click();
  await expect(notes(page)).toHaveAttribute("data-length", "2");
});

test("dragging from an empty cell draws a longer note", async ({ page }) => {
  const from = await cell(page, 0, 0);
  const to = await cell(page, 5, 0);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
  await expect(notes(page)).toHaveAttribute("data-length", "6");
});

test("bass and keys have their own notes, and a fifth key is refused", async ({ page }) => {
  await press(page, 0, 0);
  await button(page, "Keys").click();
  await expect(notes(page)).toHaveCount(0);
  for (const row of [0, 2, 4, 6]) await press(page, 0, row);
  await expect(notes(page)).toHaveCount(4);
  await press(page, 1, 8);
  await expect(notes(page)).toHaveCount(4);
  await expect(page.getByRole("status")).toContainText("Four notes at a time");
  await button(page, "Bass").click();
  await expect(notes(page)).toHaveCount(1);
});

test("changing the key moves the notes with it", async ({ page }) => {
  await press(page, 0, 2); // E flat, the third of C minor
  await expect(notes(page)).toHaveAttribute("data-name", "E♭");
  await button(page, "Major").click();
  await expect(notes(page)).toHaveAttribute("data-name", "E");
  await choose(page, "Key", "F");
  await expect(notes(page)).toHaveAttribute("data-name", "A");
});

test("all notes shows every semitone and keeps the ones outside the key", async ({ page }) => {
  await expect(grid(page)).toHaveAttribute("data-rows", "15");
  await button(page, "All notes").click();
  await expect(grid(page)).toHaveAttribute("data-rows", "25");
  await grid(page).focus();
  await page.keyboard.press("ArrowUp"); // from C to D flat, which is not in C minor
  await page.keyboard.press("Enter");
  await expect(notes(page)).toHaveAttribute("data-name", "D♭");
  await button(page, "All notes").click();
  await expect(grid(page)).toHaveAttribute("data-rows", "15");
  await expect(notes(page)).toBeVisible();
});

test("the keyboard can add, stretch and remove a note", async ({ page }) => {
  await grid(page).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(notes(page)).toHaveAttribute("data-name", "D");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(notes(page)).toHaveAttribute("data-length", "3");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(notes(page)).toHaveAttribute("data-length", "1");
  await expect(page.getByTestId("cursor")).toContainText("Step 2, D, 1 step");
  await page.keyboard.press("Enter");
  await expect(notes(page)).toHaveCount(0);
});

test("a sound can be chosen, turned and muted", async ({ page }) => {
  await button(page, "Change the sound of the Snare").click();
  const panel = page.getByRole("dialog", { name: "Snare" });
  await panel.getByText("Clap").click();
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.05);
  await panel.getByRole("slider", { name: "Length" }).fill("12");
  await panel.getByRole("button", { name: "Mute" }).click();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(button(page, "Change the sound of the Snare")).toBeFocused();
  await button(page, "Change the sound of the Snare").click();
  await expect(panel.getByRole("radio", { name: "Clap" })).toBeChecked();
  await expect(panel.getByRole("slider", { name: "Length" })).toHaveValue("12");
  await expect(panel.getByRole("button", { name: "Mute" })).toHaveAttribute("aria-pressed", "true");
});
