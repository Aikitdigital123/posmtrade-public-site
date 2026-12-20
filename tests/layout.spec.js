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
    await expect(page.locator("#showroom .case")).toHaveCount(6);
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
  expect(await hidden.getAttribute("src")).toMatch(/^data:image\/gif/); // an empty picture, nothing downloaded
  await page.locator("#showroom .case").last().scrollIntoViewIfNeeded();
  await expect(hidden).toHaveAttribute("src", /\/projects\/gillette-right\.webp$/);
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

// ---------- Stage 2 (2026-12-11) ----------
test("phone assistants: ten names at once (the rest behind «show all»), a tap opens and closes the text; desktop shows the texts as before", async ({ page, isMobile }) => {
  await page.goto("");
  const rows = page.locator(".agent-card");
  await expect(rows).toHaveCount(25);
  if (!isMobile) {
    await expect(page.locator(".agent-open").first()).toBeHidden();
    await expect(page.locator("#agent-text-0")).toBeVisible();
    return;
  }
  for (const r of (await rows.all()).slice(0, 10)) await expect(r.locator("h3")).toBeVisible();
  const btn = page.locator(".agent-open").nth(2);
  const text = page.locator("#agent-text-2");
  await expect(text).toBeHidden();
  await btn.scrollIntoViewIfNeeded();
  await btn.tap();
  await expect(btn).toHaveAttribute("aria-expanded", "true");
  await expect(text).toBeVisible();
  // the text is readable (not shrunk under the body size) and the row is a comfortable touch target
  expect(await text.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(15);
  expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(48);
  await btn.tap();
  await expect(text).toBeHidden();
  // keyboard: Enter on the focused row
  await btn.focus();
  await page.keyboard.press("Enter");
  await expect(text).toBeVisible();
});

test("phone showroom: arrows and «1 / 6» page through the cases without moving the page up or down", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the cases are rows on wider screens");
  await page.goto("");
  const grid = page.locator("#cases-grid");
  const nav = page.locator("[data-cases-nav]");
  await nav.scrollIntoViewIfNeeded();
  await expect(nav).toBeVisible();
  await page.waitForTimeout(1000); // the pictures above have loaded and the page has settled
  const back = nav.locator(".cases-back");
  const fwd = nav.locator(".cases-fwd");
  await expect(back).toBeDisabled();
  await expect(nav.locator(".cases-count b")).toHaveText("1");
  const y = await page.evaluate(() => scrollY);
  await fwd.click();
  await expect(nav.locator(".cases-count b")).toHaveText("2");
  await expect.poll(() => grid.evaluate((g) => Math.round(g.scrollLeft))).toBeGreaterThan(100);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(2);
  await fwd.click();
  await expect(nav.locator(".cases-count b")).toHaveText("3");
  await fwd.click();
  await expect(nav.locator(".cases-count b")).toHaveText("4");
  await fwd.click();
  await expect(nav.locator(".cases-count b")).toHaveText("5");
  await fwd.click();
  await expect(nav.locator(".cases-count b")).toHaveText("6");
  await expect(fwd).toBeDisabled();
  await back.click();
  await expect(nav.locator(".cases-count b")).toHaveText("5");
  for (const n of ["4", "3", "2"]) { await back.click(); await expect(nav.locator(".cases-count b")).toHaveText(n); }
  // keyboard on the focused gallery
  await grid.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(nav.locator(".cases-count b")).toHaveText("1");
  await expect.poll(() => grid.evaluate((g) => g.scrollLeft)).toBeLessThan(2); // the smooth scroll has finished
  // swiping the gallery itself also updates the counter
  await grid.evaluate((g) => g.scrollTo({ left: g.scrollWidth, behavior: "instant" }));
  await expect(nav.locator(".cases-count b")).toHaveText("6");
});

test("the 3D stand writes a face's style only when it changes; the picture comes from parent · face matrices", async ({ page }) => {
  await page.goto("");
  const stage = page.locator("[data-stand3d]");
  await stage.scrollIntoViewIfNeeded();
  // count style writes on the faces in a frame where nothing moves: the final pose, frozen
  await stage.evaluate((s) => { s.stand.speed(0); s.stand.at(29.2, 0); });
  const writes = await stage.evaluate(async (s) => {
    let n = 0;
    const mo = new MutationObserver((l) => (n += l.filter((m) => m.target.parentElement === s.querySelector(".stand3d")).length));
    mo.observe(s.querySelector(".stand3d"), { attributes: true, subtree: true, attributeFilter: ["style"] });
    s.stand.at(29.2, 0);
    await new Promise((r) => setTimeout(r, 50));
    mo.disconnect();
    return n;
  });
  expect(writes).toBe(0);
  expect(await stage.locator(".stand3d").evaluate((e) => e.style.transform)).toContain("matrix3d(");
});
