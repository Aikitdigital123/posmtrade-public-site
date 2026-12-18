// «3D до друку» (owner 2026-12-18): only the printed stand, 3D, the camera link of iPhone and Android, the link to send, what a messenger shows.
import { existsSync, readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const STANDS = ["bobsnail", "jacobs", "alpro"];
const DIST = process.env.SITE_OUT ?? "dist";
const PAGES = ["3d", ...STANDS.map((s) => `3d-${s}`)];
const SITE = process.env.SITE_URL ?? "https://aikitdigital123.github.io/posmtrade-public-site/";
const iphone = (page) =>
  page.addInitScript(() => {
    Object.defineProperty(navigator, "maxTouchPoints", { get: () => 5 });
    const real = DOMTokenList.prototype.supports;
    DOMTokenList.prototype.supports = function (t) { return t === "ar" || real.call(this, t); };
  });

test("every page has its files, its share picture and its own address", async ({}, info) => {
  test.skip(info.project.name !== "desktop", "files are the same for every profile");
  for (const s of STANDS) for (const e of ["glb", "usdz", "jpg"]) expect(existsSync(`${DIST}/3d/${s}.${e}`), `${s}.${e}`).toBe(true);
  for (const [lang, dir] of [["uk", ""], ["cs", "cs/"], ["en", "en/"]]) {
    for (const p of PAGES) {
      const html = readFileSync(`${DIST}/${dir}${p}.html`, "utf8");
      expect(html).toMatch(new RegExp(`<meta property="og:image" content="${SITE.replace(/[.]/g, "\\.")}og/${p}-${lang}\\.jpg\\?v=[0-9a-f]{8}">`)); // ?v= = new picture, new preview
      expect(html).toContain(`<meta property="og:url" content="${SITE}${dir}${p}.html">`);
      expect(existsSync(`${DIST}/og/${p}-${lang}.jpg`)).toBe(true);
    }
  }
});

for (const dir of ["", "cs/", "en/"]) {
  test(`${dir || "uk"}: no errors, no sideways scroll, accessible`, async ({ page, isMobile }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const p of PAGES) {
      await page.goto(`${dir}${p}.html`);
      await expect(page.locator("h1")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      // the 3D starts by itself on a computer: leaving earlier stops its pictures half way, and the browser reports that
      if (!isMobile) await expect(page.locator("[data-view] img")).toBeHidden({ timeout: 20_000 });
    }
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("the menu and the 3D section of the home page lead here", async ({ page, isMobile }) => {
  await page.goto("");
  await expect(page.locator(".hero a.button-3d:visible")).toHaveAttribute("href", "3d.html");
  await expect(page.locator(".hero a.button-3d:visible")).toHaveCSS("background-color", "rgb(15, 122, 85)");
  await expect(page.locator("#mockup a.button")).toHaveAttribute("href", "3d.html");
  if (isMobile) await page.locator(".menu-toggle").click();
  await page.locator(".main-nav a[href='3d.html']").click();
  await expect(page).toHaveURL(/\/3d\.html$/);
  await expect(page.locator("h1")).toBeVisible();
});

test("only the printed stand: no stage switch, 3D loads it", async ({ page, isMobile }) => {
  const glb = page.waitForResponse((r) => r.url().endsWith("/3d/jacobs.glb"));
  await page.goto("3d-jacobs.html");
  await expect(page.locator("[data-stage]")).toHaveCount(0);
  await expect(page.locator(".sp-about")).toContainText("до друку");
  if (isMobile) await page.locator("[data-turn]").click();
  expect((await glb).status()).toBe(200);
  await expect(page.locator("[data-view] canvas")).toHaveCount(1, { timeout: 20_000 });
  await expect(page.locator("[data-view] img")).toBeHidden({ timeout: 20_000 });
});

test("phone: «turn in 3D» brings the 3D into sight and says how to turn it", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("cs/3d-bobsnail.html");
  const turn = page.locator("[data-turn]");
  await turn.scrollIntoViewIfNeeded();
  await turn.click();
  const view = page.locator("[data-view]");
  await expect(view.locator("canvas")).toBeVisible({ timeout: 20_000 });
  await expect(view).toBeInViewport({ ratio: 0.6 });
  await expect(page.locator(".sp-state")).toHaveText("↔ Táhněte prstem do strany");
  const box = await view.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".sp-state")).toBeHidden();
});

test("3D that does not load leaves the picture and says so", async ({ page, isMobile }) => {
  await page.route("**/*.glb", (r) => r.abort());
  await page.goto("3d.html");
  if (isMobile) await page.locator("[data-turn]").click();
  await expect(page.locator(".sp-state")).toContainText("3D не завантажилося");
  await expect(page.locator("[data-view] img")).toBeVisible();
});

test("iPhone: the tip pops up first, its button opens the camera file of the chosen stage", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await iphone(page);
  await page.goto("cs/3d-alpro.html");
  for (const name of ["alpro"]) {
    await page.locator("[data-place]").click();
    await expect(page.locator("[data-hint]")).toBeVisible();
    const go = page.locator("[data-go]");
    const href = await go.getAttribute("href");
    expect(href).toMatch(new RegExp(`/3d/${name}\\.usdz#callToAction=`));
    expect(decodeURIComponent(href)).toContain("callToAction=Zavřít");
    expect(await go.evaluate((a) => [a.rel, a.childElementCount, a.firstElementChild.tagName])).toEqual(["ar", 1, "IMG"]);
    await page.locator("[data-hint-close]").click();
    await expect(page.locator("[data-hint]")).toBeHidden();
  }
});

test("Android: the camera link carries the full address of the 3D file", async ({ page, isMobile, browserName }) => {
  test.skip(!isMobile || browserName !== "chromium", "Android phone only");
  await page.goto("3d-bobsnail.html");
  await page.locator("[data-place]").click();
  const href = await page.locator("[data-go]").getAttribute("href");
  const query = new URLSearchParams(href.split("?")[1].split("#")[0]);
  expect(href).toMatch(/^intent:\/\/arvr\.google\.com\/scene-viewer\//);
  expect((await page.request.get(query.get("file"))).status()).toBe(200);
  expect(query.get("file")).toMatch(/\/3d\/bobsnail\.glb$/);
});

test("iPhone browser without AR: says to open Safari, no camera button", async ({ page, browserName, isMobile }) => {
  test.skip(!isMobile || browserName !== "webkit", "iPhone only");
  await page.goto("3d.html");
  await expect(page.locator("[data-other]")).toBeVisible();
  await expect(page.locator("[data-place]")).toBeHidden();
  await expect(page.locator("[data-turn]")).toBeVisible();
});

test("computer: a QR code instead of the camera button", async ({ page, isMobile }) => {
  test.skip(isMobile, "computer only");
  await page.goto("3d.html");
  await expect(page.locator("[data-qr] svg")).toBeVisible();
  await expect(page.locator("[data-qr]")).toContainText("Відкрийте на телефоні");
  await page.goto("");
  await expect(page.locator(".hero-3d")).toContainText("на телефоні");
  await page.goto("3d.html");
  await expect(page.locator("[data-place]")).toBeHidden();
});

test("the link says what it is and leads to the public address", async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    navigator.share = async (d) => { window.__sent = `${d.text}\n${d.url}`; };
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__sent = t; } } });
  });
  for (const [path, text] of [["3d-bobsnail.html", "3D-стійка Bob Snail від POSMTRADE"], ["en/3d.html", "POSMTRADE stands in 3D"]]) {
    await page.goto(path);
    await page.locator("[data-share]").click();
    await expect.poll(() => page.evaluate(() => window.__sent)).toContain(text);
    expect(await page.evaluate(() => window.__sent)).toContain(`${SITE}${path}`);
    if (!isMobile) await expect(page.locator("[data-share]")).toHaveText(/скопійовано|copied/);
  }
});

test("the camera button is in sight at once on a phone, the green button of the home page on a computer", async ({ page, isMobile, browserName }) => {
  if (isMobile && browserName === "webkit") await iphone(page); // the simulated iPhone has no camera viewer
  await page.goto(isMobile ? "3d-bobsnail.html" : "");
  const b = page.locator(isMobile ? "[data-place]" : ".hero-3d");
  await expect(b).toBeInViewport({ ratio: 0.99 });
  if (isMobile) await b.click().then(() => expect(page.locator("[data-hint]")).toBeVisible());
});

test("phone: the green button of the home page comes before the order form", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.goto("");
  const [b, form] = await Promise.all([page.locator(".hero-3d-phone").boundingBox(), page.locator("#order").boundingBox()]);
  expect(b.y + b.height).toBeLessThanOrEqual(form.y);
  await expect(page.locator(".hero-3d-phone")).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator(".hero-3d-phone")).toContainText("через камеру телефона");
  await expect(page.locator("#mockup .mockup-3d-note")).toContainText("у справжньому розмірі");
});
