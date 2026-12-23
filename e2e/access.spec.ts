import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { genres } from "../src/genres";
import { listen, loudness } from "./sound";

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const problems = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html}`);

/** Presses a key until the button has the focus, which must not take long. */
async function tabTo(page: Page, key: string, name: string) {
  for (let press = 0; press < 6; press++) {
    await page.keyboard.press(key);
    if (await button(page, name).evaluate((node) => node === document.activeElement)) return;
  }
  throw new Error(`${name} is more than six stops away`);
}

test("axe finds nothing to fix in any of the plastics", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "The page and the rules are the same in every browser");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  for (const { name } of genres) {
    await page.getByRole("combobox", { name: "Start from" }).click();
    await page.getByRole("option", { name: new RegExp(`^${name}( |$)`) }).click();
    expect(await problems(page), name).toEqual([]);
  }
});

test("axe finds nothing to fix in the panels", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "The page and the rules are the same in every browser");
  await page.goto("./");
  for (const name of ["About", "Change the sound of the Bass"]) {
    await button(page, name).click();
    expect(await problems(page), name).toEqual([]);
    await page.keyboard.press("Escape");
  }
});

test("a beat can be made without a mouse", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari reaches buttons with Option and Tab, which Playwright cannot turn on");
  await page.goto("./");
  await page.keyboard.press("Tab");
  await expect(button(page, "Play")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("combobox", { name: "Start from" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await tabTo(page, "Tab", "Kick, step 1");
  await page.keyboard.press("Enter");
  await expect(button(page, "Kick, step 1")).toHaveAttribute("aria-pressed", "true");
  await tabTo(page, "Shift+Tab", "Play");
  await page.keyboard.press("Enter");
  await expect(button(page, "Stop")).toBeFocused();
});

test("with less motion, nothing slides or fades", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const moving = await page.evaluate(
    () =>
      [...document.querySelectorAll("*")].filter((node) => {
        const { transitionDuration, animationName } = getComputedStyle(node);
        return animationName !== "none" || transitionDuration.split(", ").some((time) => parseFloat(time) > 0);
      }).length,
  );
  expect(moving).toBe(0);
});

test("a browser that cannot play says so and still shows the machine", async ({ page }) => {
  await page.addInitScript(() => Reflect.deleteProperty(window, "AudioWorkletNode"));
  await page.goto("./");
  await expect(page.getByText("This browser cannot play the sound")).toBeVisible();
  await expect(button(page, "Play")).toBeDisabled();
  await button(page, "Kick, step 2").click();
  await expect(button(page, "Kick, step 2")).toHaveAttribute("aria-pressed", "true");
});

test("when the engine does not arrive, the sound can be started again with the same beat", async ({ page }) => {
  await listen(page);
  await page.route("**/engine*.wasm", (route) => route.abort());
  await page.goto("./");
  await expect(page.getByText("The sound stopped")).toBeVisible();
  await button(page, "Kick, step 2").click();
  await page.unroute("**/engine*.wasm");
  await button(page, "Start sound again").click();
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.2);
  await expect(button(page, "Kick, step 2")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("The sound stopped")).toBeHidden();
});
