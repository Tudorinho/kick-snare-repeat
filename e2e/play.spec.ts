import { expect, test, type Page } from "@playwright/test";
import { glimpse, hear, listen, loudness } from "./sound";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("Play makes sound and Stop ends it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await listen(page);
  await page.goto("./");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".pad[data-now]").first()).toBeVisible();
  await hear(page, 0.2);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect.poll(() => loudness(page), { timeout: 8_000 }).toBeLessThan(0.01);
  expect(problems).toEqual([]);
});

test("the beat plays on when the order gets shorter than the slot that is heard", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("slider", { name: "Tempo" }).fill("180");
  await button(page, "Play").click();
  await glimpse(page, '[aria-label^="Slot 2,"][aria-current]');
  await button(page, "Remove the last slot").click({ clickCount: 7 });
  await glimpse(page, '[aria-label^="Slot 1,"][aria-current]');
  await expect(button(page, "Stop")).toBeVisible();
});

test("a pad changed before the first Play does not take the song away", async ({ page }) => {
  await page.goto("./");
  await button(page, "Kick, step 2").click();
  await expect(button(page, "Play in order")).toHaveAttribute("aria-pressed", "true");
});

test("Space plays right after a pad was pressed with the mouse", async ({ page }) => {
  await page.goto("./");
  await button(page, "Kick, step 2").click();
  await page.keyboard.press("Space");
  await expect(button(page, "Stop")).toBeVisible();
  await expect(button(page, "Kick, step 2")).toHaveAttribute("aria-pressed", "true");
});

test("a list closes with Escape and with a press elsewhere", async ({ page }) => {
  await page.goto("./");
  const list = page.getByRole("combobox", { name: "Start from" });
  await list.click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toBeHidden();
  await list.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.mouse.click(3, 3);
  await expect(page.getByRole("listbox")).toBeHidden();
});

test("a slider dragged out of its panel leaves the panel open", async ({ page }) => {
  await page.goto("./");
  await button(page, "Change the sound of the Kick").click();
  const volume = page.getByRole("slider", { name: "Volume" });
  const box = (await volume.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(20, 20, { steps: 5 });
  await page.mouse.up();
  await expect(volume).toBeVisible();
  await page.mouse.click(20, 20);
  await expect(volume).toBeHidden();
});

test("a stroke that ends outside the pads does not swallow the next key", async ({ page }) => {
  await page.goto("./");
  const box = (await button(page, "Perc, step 3").boundingBox())!;
  await page.mouse.move(box.x + 5, box.y + 5);
  await page.mouse.down();
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await button(page, "Snare, step 2").focus();
  await page.keyboard.press("Enter");
  await expect(button(page, "Snare, step 2")).toHaveAttribute("aria-pressed", "true");
});

test("About gives the focus back when it closes", async ({ page }) => {
  await page.goto("./");
  await button(page, "About").click();
  await page.keyboard.press("Escape");
  await expect(button(page, "About")).toBeFocused();
});

test("Space works from the moment Play is on the page", async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      if (!document.querySelector(".play")) return;
      observer.disconnect();
      document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " ", bubbles: true }));
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto("./");
  await expect(button(page, "Stop").or(page.locator(".pad[data-now]").first()).first()).toBeVisible();
});
