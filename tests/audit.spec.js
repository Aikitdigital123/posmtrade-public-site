// Independent audit 2026-12-11 (AUD-001…011): form validation and accessibility, failures of the form service,
// privacy notice, share metadata, sitemap, security policy and an automatic WCAG check (axe).
// Nothing reaches the real form service: every call is answered here or blocked.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { pages3d } from "../build/page3d.mjs";

// never open the computer's mail app from a test (Firefox/WebKit on macOS hand mailto: links to Mail)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => (window.__noMailApp = true));
});

const LANGS = [
  { dir: "", lang: "uk", name: "Вкажіть ім’я", format: "Перевірте телефон", privacy: "privacy.html#form" },
  { dir: "cs/", lang: "cs", name: "Vyplňte jméno", format: "Zkontrolujte telefon", privacy: "privacy.html#form" },
  { dir: "en/", lang: "en", name: "Please enter your name", format: "Please check the phone", privacy: "privacy.html#form" },
];
const OK = { status: 200, contentType: "application/json", body: JSON.stringify({ success: true, message: "Email sent successfully!" }) };

// counts the calls to the form service and answers them with `reply` (or blocks them)
async function service(page, reply) {
  const calls = [];
  await page.route("https://api.web3forms.com/**", async (route) => {
    calls.push(route.request().postData() ?? "");
    if (!reply) return route.abort();
    if (reply.delay) await new Promise((r) => setTimeout(r, reply.delay));
    return route.fulfill(reply.res);
  });
  return calls;
}

test("form errors: aria-invalid=\"true\", own message per field, focus on the first wrong field, in all three languages", async ({ page }) => {
  await service(page);
  for (const l of LANGS) {
    await page.goto(l.dir);
    const form = page.locator("#order");
    await form.locator('[name="name"]').fill("   "); // only spaces = empty
    await form.locator(".order-send").click();
    const name = form.locator('[name="name"]');
    const contact = form.locator('[name="contact"]');
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(contact).toHaveAttribute("aria-invalid", "true");
    await expect(name).toBeFocused();
    await expect(form.locator("#order-name-err")).toHaveText(l.name);
    await expect(form.locator("#order-name-err")).toBeVisible();
    // the error line is read together with the field
    expect(await name.getAttribute("aria-describedby")).toBe("order-name-err");
    await expect(form.locator(".order-error")).toHaveAttribute("role", "alert");
    // a wrong contact gets the format message; correcting it clears the mark while typing
    await name.fill("Тест");
    await contact.fill("x");
    await form.locator(".order-send").click();
    await expect(name).not.toHaveAttribute("aria-invalid", /.*/);
    await expect(contact).toHaveAttribute("aria-invalid", "true");
    await expect(contact).toBeFocused();
    await expect(form.locator("#order-contact-err")).toContainText(l.format);
    await contact.fill("+420 601 123 456");
    await expect(contact).not.toHaveAttribute("aria-invalid", /.*/);
    await expect(form.locator("#order-contact-err")).toBeHidden();
  }
});

test("contact check accepts international phones and e-mails, refuses nonsense", async ({ page }) => {
  await service(page);
  await page.goto("");
  const form = page.locator("#order");
  await form.evaluate((f) => delete f.dataset.key); // e-mail-app path: nothing is sent anywhere
  await form.locator('[name="name"]').fill("Тест");
  const contact = form.locator('[name="contact"]');
  const good = ["+380 67 123 45 67", "+44 (20) 7946-0123", "0671234567", "+1.415.555.0100", "jmeno.prijmeni@firma.cz", "a@b.co"];
  const bad = ["x", "12345", "abc@", "@firma.cz", "+380 67 abc", "1234567890123456"];
  for (const v of bad) {
    await contact.fill(v);
    await form.locator(".order-send").click();
    await expect(contact, v).toHaveAttribute("aria-invalid", "true");
    await expect(form.locator(".order-done")).toBeHidden();
  }
  for (const v of good) {
    await contact.fill(v);
    await form.locator(".order-send").click();
    await expect(form.locator(".order-done"), v).toBeVisible();
    await form.locator(".order-done [data-order-again]").click();
  }
});

test("long values are capped, spaces trimmed in the e-mail text", async ({ page }) => {
  await service(page);
  await page.goto("");
  const form = page.locator("#order");
  for (const [n, max] of [["name", "100"], ["contact", "120"], ["qty", "12"]]) await expect(form.locator(`[name="${n}"]`)).toHaveAttribute("maxlength", max);
  await expect(form.locator('[name="note"]')).toHaveAttribute("maxlength", "1000");
  await form.locator('[name="name"]').fill("x".repeat(500));
  expect((await form.locator('[name="name"]').inputValue()).length).toBe(100);
  await form.evaluate((f) => delete f.dataset.key);
  await form.locator('[name="name"]').fill("  Іван   Петренко  ");
  await form.locator('[name="contact"]').fill(" +380 67 123 45 67 ");
  await form.locator(".order-send").click();
  const body = decodeURIComponent((await form.getAttribute("data-mailto")).split("body=")[1]);
  expect(body).toBe("Ім’я: Іван Петренко\nТелефон або e-mail: +380 67 123 45 67");
});

test("double click sends once; the same request again within two minutes is not sent twice", async ({ page }) => {
  const calls = await service(page, { res: OK, delay: 600 });
  await page.goto("");
  const form = page.locator("#order");
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("test@example.com");
  await form.evaluate((f) => { f.requestSubmit(); f.requestSubmit(); f.requestSubmit(); });
  await expect(form.locator(".order-send")).toBeDisabled();
  await expect(form.locator(".order-send")).toHaveAttribute("aria-busy", "true");
  await expect(form.locator(".order-ok")).toBeVisible();
  expect(calls.length).toBe(1);
  expect(calls[0]).toContain("test@example.com");
  await form.locator(".order-ok [data-order-again]").click();
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("test@example.com");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-ok")).toBeVisible();
  expect(calls.length).toBe(1);
});

for (const [what, res] of [
  ["429 too many requests", { status: 429, contentType: "application/json", body: '{"success":false,"message":"Too may requests. Please try later!"}' }],
  ["500 server error", { status: 500, contentType: "application/json", body: '{"statusCode":500}' }],
  ["200 with success=false", { status: 200, contentType: "application/json", body: '{"success":false}' }],
]) {
  test(`service answers ${what}: the e-mail app takes over and the typed fields stay`, async ({ page }) => {
    const calls = await service(page, { res });
    await page.goto("en/");
    const form = page.locator("#order");
    await form.locator('[name="name"]').fill("Test");
    await form.locator('[name="contact"]').fill("+44 20 7946 0123");
    await form.locator(".order-send").click();
    await expect(form.locator(".order-done")).toBeVisible();
    expect(calls.length).toBe(1);
    expect(decodeURIComponent(await form.getAttribute("data-mailto"))).toContain("Name: Test");
    await expect(form.locator(".order-send")).toBeEnabled();
    await form.locator(".order-done [data-order-again]").click();
    await expect(form.locator('[name="name"]')).toHaveValue("Test");
    await expect(form.locator('[name="contact"]')).toHaveValue("+44 20 7946 0123");
  });
}

test("network failure and offline: nothing lost, e-mail app path; offline sends no request at all", async ({ page, context }) => {
  const calls = await service(page); // aborted = network failure
  await page.goto("");
  const form = page.locator("#order");
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("test@example.com");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-done")).toBeVisible();
  expect(calls.length).toBe(1);
  await form.locator(".order-done [data-order-again]").click();
  await expect(form.locator('[name="name"]')).toHaveValue("Тест");
  await context.setOffline(true);
  await form.locator('[name="contact"]').fill("+380 67 123 45 67");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-done")).toBeVisible();
  expect(calls.length).toBe(1);
  await context.setOffline(false);
});

test("timeout: a service that never answers is given up after 15 s and the e-mail app takes over", async ({ page }) => {
  test.setTimeout(40_000);
  await page.route("https://api.web3forms.com/**", () => {}); // never answered
  await page.goto("");
  const form = page.locator("#order");
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("test@example.com");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-send")).toBeDisabled();
  await expect(form.locator(".order-done")).toBeVisible({ timeout: 20_000 });
  await form.locator(".order-done [data-order-again]").click();
  await expect(form.locator('[name="contact"]')).toHaveValue("test@example.com");
});

test("privacy notice: the form names the service and links to the privacy section that describes it", async ({ page }) => {
  for (const l of LANGS) {
    await page.goto(l.dir);
    const hint = page.locator("#order .order-hint");
    await expect(hint).toContainText("Web3Forms");
    await expect(hint).not.toContainText(/прямо на пошту|přímo do|directly/i);
    await expect(hint.locator("a")).toHaveAttribute("href", l.privacy);
    await hint.locator("a").click();
    await expect(page).toHaveURL(/privacy\.html#form$/);
    const section = page.locator("#form");
    await expect(section).toBeVisible();
    await expect(section).toContainText("Web3Forms");
    await expect(section.locator('a[href="https://web3forms.com/dpa"]')).toHaveCount(1);
  }
});

test("share metadata, structured data and sitemap", async ({ page, request }) => {
  for (const l of LANGS) {
    await page.goto(l.dir);
    const meta = (sel) => page.locator(sel).first().getAttribute("content");
    expect(await meta('meta[property="og:image"]')).toMatch(new RegExp(`/og/${l.lang}\\.jpg\\?v=[0-9a-f]{8}$`));
    expect(await meta('meta[name="twitter:card"]')).toBe("summary_large_image");
    expect(await meta('meta[property="og:type"]')).toBe("website");
    const img = await request.get(`og/${l.lang}.jpg`);
    expect(img.status()).toBe(200);
    expect(img.headers()["content-type"]).toContain("image/jpeg");
    const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
    expect(ld["@type"]).toBe("Organization");
    expect(ld.name).toBe("POSMTRADE");
    expect(ld.telephone).toBe("+380 432 55 10 38");
    expect(ld.address.addressCountry).toBe("UA");
  }
  // the legal pages carry no organisation block, but the same share data
  await page.goto("cs/terms.html");
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(0);
  const sm = await request.get("sitemap.xml");
  expect(sm.status()).toBe(200);
  const xml = await sm.text();
  expect(xml.match(/<url>/g).length).toBe(3 * (3 + pages3d.length)); // 3 languages × (home, privacy, terms, pages «3D до друку»)
  expect(xml).not.toContain("/uk/"); // the uk/ copies point their canonical at the root
  for (const u of [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])) {
    const path = u.replace(process.env.SITE_URL ?? "https://aikitdigital123.github.io/posmtrade-public-site/", "");
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test("security policy: every page has one, nothing on the page breaks it", async ({ page }) => {
  const violations = [];
  page.on("console", (m) => /Content Security Policy|Refused to/i.test(m.text()) && violations.push(m.text()));
  await page.addInitScript(() => document.addEventListener("securitypolicyviolation", (e) => console.log(`Refused to: ${e.violatedDirective} ${e.blockedURI}`)));
  await service(page, { res: OK });
  for (const path of ["", "cs/", "en/", "privacy.html", "cs/terms.html"]) {
    await page.goto(path);
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self' https://api.web3forms.com");
    await page.evaluate(() => window.scrollBy(0, 4000)); // (mobile WebKit has no mouse wheel)
    await page.waitForTimeout(400);
  }
  // the form still reaches its service under the policy
  await page.goto("");
  const form = page.locator("#order");
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("test@example.com");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-ok")).toBeVisible();
  expect(violations).toEqual([]);
});

for (const l of LANGS) {
  test(`axe WCAG 2.2 AA: no serious or critical problem (${l.lang})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(l.dir);
    const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    const bad = res.violations.filter((v) => ["serious", "critical"].includes(v.impact));
    expect(bad.map((v) => `${v.id}: ${v.nodes.length}× ${v.nodes[0]?.target}`)).toEqual([]);
  });
}

test("axe: the form in its error state", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await service(page);
  await page.goto("");
  await page.locator("#order .order-send").click();
  await page.waitForTimeout(600); // the hero has faded in
  const res = await new AxeBuilder({ page }).include("#order").withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(res.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
});

test("keyboard: Tab reaches the form fields in order and Enter submits", async ({ page, isMobile, browserName }) => {
  test.skip(isMobile, "keyboard order is checked on desktop");
  test.skip(browserName === "webkit", "WebKit/Safari: Tab skips selects and links unless «Press Tab to highlight each item» is on");
  await service(page);
  await page.goto("");
  const order = [];
  for (let i = 0; i < 40 && order.length < 4; i++) {
    await page.keyboard.press("Tab");
    const n = await page.evaluate(() => document.activeElement?.closest("#order") && (document.activeElement.name || document.activeElement.className));
    if (n && !order.includes(n)) order.push(n);
  }
  expect(order.slice(0, 3)).toEqual(["type", "name", "contact"]);
  await page.keyboard.press("Enter");
  await expect(page.locator("#order-name-err")).toBeVisible();
  await expect(page.locator('#order [name="name"]')).toBeFocused();
});
