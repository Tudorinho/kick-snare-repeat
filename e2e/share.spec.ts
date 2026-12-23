import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { toLink } from "../src/beat/bytes";
import { emptyBeat, putHits, setOrder, setTempo } from "../src/beat/edit";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const pad = (page: Page, drum: string, step: number) =>
  page.getByRole("button", { name: new RegExp(`^${drum}, step ${step}(,|$)`) });
const tempo = (page: Page) => page.getByRole("slider", { name: "Tempo" });

/** Two bars at 120 BPM with one kick. */
const shared = setOrder(setTempo(putHits(emptyBeat(), "A", "kick", 0, 1), 120), ["A", "A"]);
const link = toLink(shared);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text: string) => void Object.assign(window, { copied: text }) },
    });
  });
});

test("a beat and its undo are still there after a reload", async ({ page }) => {
  await page.goto("./");
  await tempo(page).fill("101");
  await pad(page, "Kick", 2).click();
  await expect(page.getByText("your beat from last time")).toBeHidden();
  await page.reload();
  await expect(page.getByRole("status")).toContainText("This is your beat from last time");
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "true");
  await button(page, "Undo").click();
  await expect(pad(page, "Kick", 2)).toHaveAttribute("aria-pressed", "false");
  await button(page, "Undo").click();
  await expect(tempo(page)).toHaveValue("100");
});

test("a copied link opens the same beat somewhere else", async ({ page, browser }) => {
  await page.goto("./");
  await tempo(page).fill("99");
  await pad(page, "Perc", 1).click();
  await button(page, "Copy link").click();
  await expect(page.getByRole("status")).toContainText("Link copied");
  const url = await page.evaluate(() => (window as unknown as { copied: string }).copied);

  const other = await (await browser.newContext()).newPage();
  await other.goto(url);
  await expect(tempo(other)).toHaveValue("99");
  await expect(pad(other, "Perc", 1)).toHaveAttribute("aria-pressed", "true");
  await expect(button(other, "Back to my beat")).toBeHidden(); // a first visit has no beat to go back to
  await other.context().close();
});

test("a shared beat replaces the visitor's own only once it is changed", async ({ page }) => {
  await page.goto("./");
  await tempo(page).fill("77");
  await page.goto(`./#${link}`);
  await expect(tempo(page)).toHaveValue("120");

  // Untouched: a visit without the link still has the old beat.
  await button(page, "Back to my beat").click();
  await expect(tempo(page)).toHaveValue("77");
  expect(new URL(page.url()).hash).toBe("");

  await page.goto(`./#${link}`);
  await pad(page, "Snare", 5).click();
  await expect(button(page, "Back to my beat")).toBeHidden();
  await page.reload();
  await expect(tempo(page)).toHaveValue("120");
  await expect(pad(page, "Snare", 5)).toHaveAttribute("aria-pressed", "true");
  await button(page, "Undo").click();
  await expect(tempo(page)).toHaveValue("120"); // the shared beat, untouched
  await button(page, "Undo").click();
  await expect(tempo(page)).toHaveValue("77");
});

test("a link that is cut short leaves the beat alone and says so", async ({ page }) => {
  await page.goto(`./#${link.slice(0, -6)}`);
  await expect(page.getByRole("status")).toContainText("This link is incomplete");
  await expect(tempo(page)).toHaveValue("100");
});

test("a link from a newer version asks for a reload", async ({ page }) => {
  const newer = Buffer.from([2, 2]).toString("base64url");
  await page.goto("./");
  await tempo(page).fill("88");
  await page.evaluate((hash) => (location.hash = hash), newer);
  await expect(page.getByRole("status")).toContainText("made with a newer version. Reload the page.");
  await expect(tempo(page)).toHaveValue("88");
});

test("without a clipboard the link is shown, ready to copy by hand", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("refused"));
  });
  await button(page, "Copy link").click();
  const field = page.getByRole("dialog", { name: "Copy link" }).getByRole("textbox");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(/#[\w-]{200,}$/);
});

test("the WAV holds the whole order, played once", async ({ page }) => {
  await page.goto(`./#${link}`);
  const download = page.waitForEvent("download");
  await button(page, "Save WAV").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("kick-snare-repeat-blank.wav");
  const wav = await readFile(await file.path());
  expect(wav.toString("latin1", 0, 4)).toBe("RIFF");
  const seconds = (wav.length - 44) / 4 / 44_100;
  expect(seconds).toBeGreaterThanOrEqual(4);
  expect(seconds).toBeLessThan(8);
  const loudest = (from: number) => {
    let peak = 0;
    for (let at = 44 + from * 44_100 * 4; at < 44 + (from + 0.2) * 44_100 * 4; at += 4)
      peak = Math.max(peak, Math.abs(wav.readInt16LE(at)));
    return peak;
  };
  expect(loudest(0)).toBeGreaterThan(5_000);
  expect(loudest(2)).toBeGreaterThan(5_000);
});

test("an empty beat is not saved as a WAV", async ({ page }) => {
  await page.goto(`./#${toLink(emptyBeat())}`);
  await button(page, "Save WAV").click();
  await expect(page.getByRole("status")).toContainText("Add something first");
});
