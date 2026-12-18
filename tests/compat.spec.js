// Older browsers (audit 2026-12-18: Firefox 99 had no Array.findLastIndex, the 3D stand threw and took the order form with it).
// Functions that browsers of 2021-2022 lack are removed before the page starts; everything important must still work.
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://api.web3forms.com/**", (r) => r.fulfill({ json: { success: true } }));
  await page.addInitScript(() => (window.__noMailApp = true));
});
const fill = async (page) => {
  await page.locator("[name=name]").fill("Тест");
  await page.locator("[name=contact]").fill("+380 67 123 45 67");
  await page.locator(".order-send").click();
  await expect(page.locator(".order-ok")).toBeVisible();
};

test("without the functions of newer browsers: no error, the stand runs and the order is sent", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    for (const k of ["findLast", "findLastIndex", "at", "toSorted", "toReversed", "toSpliced", "with"]) delete Array.prototype[k];
    for (const k of ["at", "replaceAll"]) delete String.prototype[k];
    for (const k of ["hasOwn", "groupBy"]) delete Object[k];
    delete AbortSignal.timeout;
    delete window.structuredClone;
    delete window.requestIdleCallback;
  });
  await page.goto("");
  await expect.poll(() => page.evaluate(() => document.querySelector("[data-stand3d]").standState?.().parts ?? 0)).toBeGreaterThan(20);
  await fill(page);
  expect(errors).toEqual([]);
});

test("a stand that cannot start never takes the menu and the order form with it", async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    const real = ResizeObserver.prototype.observe;
    ResizeObserver.prototype.observe = function (el, o) {
      if (el.matches?.("[data-stand3d]")) throw new Error("no stand");
      return real.call(this, el, o);
    };
  });
  await page.goto("");
  await expect(page.locator("[data-stand3d]")).toBeHidden();
  if (isMobile) {
    await page.locator(".menu-toggle").click();
    await expect(page.locator(".main-nav")).toHaveClass(/is-open/);
    await page.locator(".menu-toggle").click();
  }
  await fill(page);
});

test("Android without the Google viewer: says so and shows the stand in 3D", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium", "Android phone only");
  await page.goto("3d-jacobs.html#no-ar");
  await expect(page.locator("[data-no-ar]")).toBeVisible();
  await expect(page.locator("[data-view] img")).toBeHidden({ timeout: 20_000 });
  expect(new URL(page.url()).hash).toBe("");
});

test("without JavaScript the order form posts itself and never puts the name into the address", async ({ browser, baseURL }) => {
  const c = await browser.newContext({ javaScriptEnabled: false });
  const page = await c.newPage();
  let sent = null;
  await page.route("https://api.web3forms.com/**", (r) => {
    sent = { method: r.request().method(), body: new URLSearchParams(r.request().postData()) };
    return r.fulfill({ contentType: "text/html", body: "ok" });
  });
  await page.goto(baseURL);
  // force: with scripts off the WebKit test tool waits for ever for the button to "stand still"; the page itself is fine
  await page.locator(".order-send").click({ force: true });
  expect(sent).toBeNull(); // the browser asks for the two required fields
  await page.locator("[name=name]").fill("Тест");
  for (const bad of ["x", "123", "a@b", "ivan@", "+38067abc4567"]) {
    await page.locator("[name=contact]").fill(bad);
    await page.locator(".order-send").click({ force: true });
    expect(sent, bad).toBeNull();
  }
  for (const good of ["ivan@posm.ua", "+420 (777) 123-456", "067.123.45.67"]) {
    await page.locator("[name=contact]").fill(good);
    expect(await page.locator("[name=contact]:valid").count(), good).toBe(1);
  }
  await page.locator("[name=contact]").fill("+380671234567");
  await page.locator(".order-send").click({ force: true });
  await expect.poll(() => sent?.method).toBe("POST");
  expect(sent.body.get("access_key")).toBeTruthy();
  expect(sent.body.get("name")).toBe("Тест");
  expect(page.url()).not.toContain("380671234567");
  await c.close();
});

test("an error anywhere else in the script: menu, order form and all texts stay", async ({ page, isMobile }) => {
  await page.addInitScript(() => delete window.IntersectionObserver);
  await page.goto("");
  if (isMobile) {
    await page.locator(".menu-toggle").click();
    await expect(page.locator(".main-nav")).toHaveClass(/is-open/);
    await page.locator(".menu-toggle").click();
  }
  expect(await page.locator(".reveal:not(.is-visible)").count()).toBe(0);
  await fill(page);
});

test("280 px: nothing wider than the screen, the menu button is whole", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  for (const path of ["", "cs/", "en/", "3d.html", "cs/3d-jacobs.html", "privacy.html"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(280);
    const b = await page.locator(".menu-toggle").boundingBox();
    expect(b.x + b.width, path).toBeLessThanOrEqual(280);
  }
});

test("Android app browser that ignores the camera link: the page says so", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium", "Android phone only");
  await page.goto("3d-jacobs.html");
  await page.locator("[data-place]").click();
  await page.evaluate(() => document.querySelector("[data-go]").addEventListener("click", (e) => e.preventDefault()));
  await page.locator("[data-go]").click();
  await expect(page.locator("[data-no-ar]")).toBeVisible({ timeout: 8000 });
  await expect(page.locator("[data-view] img")).toBeVisible(); // only a question: no 3D that would slow a camera still opening
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(page.locator("[data-no-ar]")).toBeHidden(); // it opened after all
});

test("Android camera that opens after 3 seconds: no false alarm", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium", "Android phone only");
  await page.goto("3d-jacobs.html");
  await page.locator("[data-place]").click();
  await page.evaluate(() => {
    document.querySelector("[data-go]").addEventListener("click", (e) => e.preventDefault());
    window.seen = false;
    new MutationObserver(() => (window.seen ||= !document.querySelector("[data-no-ar]").hidden)).observe(document.querySelector("[data-no-ar]"), { attributes: true });
  });
  await page.locator("[data-go]").click();
  await page.waitForTimeout(3000);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.waitForTimeout(3500);
  expect(await page.evaluate(() => window.seen)).toBe(false);
});
