// Optimisation 2026-12-11: one case study per delivered project, one contact banner, orientation aids,
// deferred 3D views and a shorter phone page.
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => (window.__noMailApp = true));
  await page.route("https://api.web3forms.com/**", (r) => r.abort());
});

test("delivered projects are shown once: in the showroom band, in-store picture first, then the 3D views", async ({ page, isMobile }) => {
  for (const dir of ["", "cs/", "en/"]) {
    await page.goto(dir);
    await expect(page.locator("#showroom .case")).toHaveCount(3);
    await expect(page.locator("#projects .case")).toHaveCount(0);
    await expect(page.locator(".showroom-item")).toHaveCount(0);
    for (const c of await page.locator("#showroom .case").all()) {
      await expect(c.locator(".case-img")).toHaveCount(4);
      await expect(c.locator(".case-img").first()).toHaveAttribute("src", /-store\.webp$/);
      await expect(c.locator("h3")).toBeVisible();
    }
  }
  const grid = page.locator("#showroom .cases-grid");
  await expect(grid).toHaveAttribute("tabindex", "0");
  const sideways = await grid.evaluate((g) => g.scrollWidth > g.clientWidth + 10);
  expect(sideways).toBe(isMobile); // phone: one case per swipe; desktop: one row per case
});

test("the 3D views behind the first picture load only when the case comes near the screen", async ({ page }) => {
  await page.goto("");
  const hidden = page.locator("#showroom .case").last().locator(".case-img").nth(1);
  expect(await hidden.getAttribute("src")).toBeNull();
  await page.locator("#showroom .case").last().scrollIntoViewIfNeeded();
  await expect(hidden).toHaveAttribute("src", /\/posmtrade-public-site\/projects\/alpro-right\.webp$/);
  await expect.poll(() => hidden.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
});

test("one contact banner: «have a product to show?» and the order button live inside it", async ({ page }) => {
  await page.goto("");
  await expect(page.locator(".cta-band")).toHaveCount(1);
  await expect(page.locator("#contact .contact-card .cta-band a[href='#order']")).toBeVisible();
  await expect(page.locator(".cta-band-wrap")).toHaveCount(0);
});

test("a phone number right under the order form; reading progress grows with the scroll", async ({ page }) => {
  await page.goto("");
  const call = page.locator("#order .order-call a");
  await expect(call).toHaveAttribute("href", "tel:+380432551038");
  await expect(call).toBeVisible();
  const bar = page.locator(".read-progress");
  const scale = () => bar.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
  expect(await scale()).toBeLessThan(0.02);
  await page.evaluate(() => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 2));
  await expect.poll(scale).toBeGreaterThan(0.4);
});

test("phone page is at least 15 % shorter than before (17 592 px at 390 px)", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  for (const dir of ["", "cs/", "en/"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(dir);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(14950);
  }
});
