// Off screen nothing animates (optimisation 2026-12-11): the 3D stand, the projects timer and the materials band
// stop asking for frames when they leave the screen and start again when they come back.
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.__noMailApp = true;
    const raf = window.requestAnimationFrame.bind(window);
    window.__raf = 0;
    window.requestAnimationFrame = (f) => raf((t) => (window.__raf++, f(t)));
  });
});

test("parked at the footer the page asks for (almost) no animation frames; back at the top the stand runs again", async ({ page }) => {
  await page.goto("");
  const stage = page.locator("[data-stand3d]");
  await stage.scrollIntoViewIfNeeded();
  await expect.poll(() => stage.evaluate((s) => s.standState().step), { timeout: 8000 }).toBeGreaterThanOrEqual(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(2500); // one-off work after the jump (counters count up for 1.8 s) is over
  const a = await page.evaluate(() => window.__raf);
  await page.waitForTimeout(1500);
  const frames = (await page.evaluate(() => window.__raf)) - a;
  expect(frames).toBeLessThan(10); // before: ~240–340 per second
  await stage.scrollIntoViewIfNeeded();
  // back on screen the stand asks for frames again (how many depends on the machine's load, so only "it runs")
  const b = await page.evaluate(() => window.__raf);
  await expect.poll(async () => (await page.evaluate(() => window.__raf)) - b, { timeout: 3000 }).toBeGreaterThan(10);
});
