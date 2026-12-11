// Marina 2026-12-10: order form visible at once in the hero; tabletop displays tab shows the same drawing/text as the service card.
import { expect, test } from "@playwright/test";

// never open the computer's mail app from a test (Firefox/WebKit on macOS hand mailto: links to Mail)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => (window.__noMailApp = true));
});

// Tests never reach the real form service: every call is answered here or blocked.
test.beforeEach(async ({ page }) => {
  await page.route("https://api.web3forms.com/**", (route) => route.abort());
});

test("order form is visible on the first screen and builds the e-mail", async ({ page, isMobile }) => {
  for (const dir of ["", "cs/", "en/"]) {
    await page.goto(dir);
    const form = page.locator("#order");
    await expect(form).toBeVisible();
    const box = await form.locator(".order-title").boundingBox();
    expect(box.y).toBeLessThan(page.viewportSize().height);
    // phone: the whole logo instead of the header order button (owner 2026-12-11)
    await expect(page.locator(".order-link")).toBeVisible({ visible: !isMobile });
  }
  await page.goto("");
  const form = page.locator("#order");
  await form.evaluate((f) => delete f.dataset.key); // the e-mail-app path
  await form.locator(".order-send").click();
  await expect(form.locator(".order-error")).toBeVisible();
  await expect(form.locator('[name="name"]')).toBeFocused();
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("+380 00 000 00 00");
  // what is needed: one choice in the select (owner 2026-12-11); quantity and comment are behind "add quantity and comment"
  await form.locator('select[name="type"]').selectOption("Настільні дисплеї");
  await expect(form.locator('select[name="type"]')).toHaveValue("Настільні дисплеї");
  await expect(form.locator('[name="qty"]')).toBeHidden();
  await form.locator(".order-more summary").click();
  await form.locator('[name="qty"]').fill("50");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-error")).toBeHidden();
  const href = await form.getAttribute("data-mailto");
  expect(href).toMatch(/^mailto:posmtrade\.office@gmail\.com\?subject=/);
  const body = decodeURIComponent(href.split("body=")[1]);
  expect(body).toContain("Ім’я: Тест");
  expect(body).toContain("Що потрібно: Настільні дисплеї");
  expect(body).toContain("Кількість, шт.: 50");
  // confirmation with the address and the copy fallback; "fill in again" brings the fields back
  await expect(form.locator(".order-done")).toBeVisible();
  await expect(form.locator(".order-done a")).toHaveText("posmtrade.office@gmail.com");
  await expect(form.locator('[name="name"]')).toBeHidden();
  await form.locator(".order-done [data-order-again]").click();
  await expect(form.locator('[name="name"]')).toBeVisible();
  await expect(form.locator(".order-done")).toBeHidden();
});

test("order form: a select with every product, labels above the fields, no sideways scroll, nothing chosen = no type in the e-mail", async ({ page }) => {
  await page.goto("");
  const form = page.locator("#order");
  const select = form.locator('select[name="type"]');
  await expect(select.locator("option")).toHaveCount(10); // the prompt + 8 product types + "other / don't know"
  await expect(select).toHaveValue("");
  await expect(form.getByLabel("Що потрібно")).toBeVisible();
  await expect(form.getByLabel("Ім’я *")).toBeVisible();
  // one field height for the select and the inputs
  const heights = await form.locator('select, input[name="name"], input[name="contact"]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
  expect(new Set(heights).size).toBe(1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await form.boundingBox();
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  await form.evaluate((f) => delete f.dataset.key);
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("test@example.com");
  await form.locator(".order-send").click();
  const body = decodeURIComponent((await form.getAttribute("data-mailto")).split("body=")[1]);
  expect(body).toBe("Ім’я: Тест\nТелефон або e-mail: test@example.com");
});

test("tabletop displays tab: same drawing and text as the service card", async ({ page }) => {
  await page.goto("");
  await page.locator("#pt-table").click();
  const panel = page.locator("#pp-table");
  await expect(panel).toBeVisible();
  await expect(panel.locator("svg")).toHaveAttribute("data-iso", "table");
  const card = page.locator(".service-card", { hasText: "Настільні дисплеї" });
  await expect(panel.locator("p")).toHaveText(await card.locator("p").innerText());
  await expect(page.locator("#projects")).not.toContainText("Баркет");
});

test("with a Web3Forms key the request is sent to the service; when it fails the e-mail app opens", async ({ page }) => {
  await page.goto("");
  const form = page.locator("#order");
  await form.evaluate((f) => (f.dataset.key = "test-key"));
  let payload = null;
  let fail = false;
  await page.route("https://api.web3forms.com/submit", async (route) => {
    const req = route.request();
    expect(req.headers()["content-type"]).toMatch(/^multipart\/form-data/); // no CORS preflight
    payload = Object.fromEntries(
      [...req.postData().matchAll(/name="([^"]+)"\r\n\r\n([^\r]*)/g)].map((m) => [m[1], m[2]]),
    );
    await route.fulfill({ status: fail ? 500 : 200, contentType: "application/json", body: JSON.stringify({ success: !fail }) });
  });
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("test@example.com");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-ok")).toBeVisible();
  expect(payload).toMatchObject({ access_key: "test-key", replyto: "test@example.com", "Ім’я": "Тест" });
  expect(payload.subject).toContain("POSMTRADE");
  expect(await form.getAttribute("data-mailto")).toBeNull();
  await form.locator(".order-ok [data-order-again]").click();
  await expect(form.locator('[name="name"]')).toHaveValue("");
  fail = true;
  await form.locator('[name="name"]').fill("Тест 2");
  await form.locator('[name="contact"]').fill("+380 00 000 00 00");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-done")).toBeVisible();
  await expect(form.locator(".order-ok")).toBeHidden();
  expect(await form.getAttribute("data-mailto")).toMatch(/^mailto:posmtrade\.office@gmail\.com/);
  expect(payload.replyto).toBeUndefined();
});

test("the banner «have a product to show?» leads to the order form", async ({ page }) => {
  await page.goto("");
  await page.locator(".cta-band .button").click();
  await expect(page.locator("#order .order-title")).toBeInViewport();
  const border = await page.locator(".order-send").evaluate((b) => getComputedStyle(b).borderTopWidth);
  expect(border).toBe("0px");
});

test("hero across widths: the form uses the width, on a tablet the stand stands beside it, on a narrow phone the contact fields stack", async ({ page, isMobile }) => {
  test.skip(isMobile, "sizes the window itself");
  for (const [w, beside] of [[1280, true], [820, true], [700, false], [380, false]]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto("");
    const form = await page.locator("#order").boundingBox();
    const stand = await page.locator(".hero-visual").boundingBox();
    expect(stand.x > form.x + form.width - 1, `${w}: stand beside the form`).toBe(beside);
    if (!beside) {
      expect(stand.y, `${w}: the form before the stand (Marina)`).toBeGreaterThan(form.y + form.height - 1);
      expect(form.width, `${w}: the form uses the width`).toBeGreaterThan(w - 2 * 48);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${w}: no sideways scroll`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 340, height: 800 });
  await page.goto("");
  const n = await page.locator('#order input[name="name"]').boundingBox();
  const c = await page.locator('#order input[name="contact"]').boundingBox();
  expect(c.y).toBeGreaterThan(n.y + n.height - 1);
});
