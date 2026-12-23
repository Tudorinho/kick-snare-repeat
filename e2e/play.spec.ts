import { expect, test } from "@playwright/test";
import { listen, loudness } from "./sound";

test("Play makes sound and Stop ends it", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await listen(page);
  await page.goto("./");
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".pad[data-now]").first()).toBeVisible();
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.2);
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect.poll(() => loudness(page), { timeout: 8_000 }).toBeLessThan(0.01);
  expect(problems).toEqual([]);
});
