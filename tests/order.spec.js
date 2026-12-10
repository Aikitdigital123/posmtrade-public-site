// Marina 2026-12-10: order form visible at once in the hero; tabletop displays tab shows the same drawing/text as the service card.
import { expect, test } from "@playwright/test";

test("order form is visible on the first screen and builds the e-mail", async ({ page }) => {
  for (const dir of ["", "cs/", "en/"]) {
    await page.goto(dir);
    const form = page.locator("#order");
    await expect(form).toBeVisible();
    const box = await form.locator(".order-title").boundingBox();
    expect(box.y).toBeLessThan(page.viewportSize().height);
    await expect(page.locator(".order-link")).toBeVisible();
  }
  await page.goto("");
  const form = page.locator("#order");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-error")).toBeVisible();
  await expect(form.locator('[name="name"]')).toBeFocused();
  await form.locator('[name="name"]').fill("Тест");
  await form.locator('[name="contact"]').fill("+380 00 000 00 00");
  await form.locator('[name="type"]').selectOption({ index: 1 });
  await form.locator('[name="qty"]').fill("50");
  await form.locator(".order-send").click();
  await expect(form.locator(".order-error")).toBeHidden();
  const href = await form.getAttribute("data-mailto");
  expect(href).toMatch(/^mailto:[^?]+@branaldi-sv\.com\?subject=/);
  const body = decodeURIComponent(href.split("body=")[1]);
  expect(body).toContain("Ім’я: Тест");
  expect(body).toContain("Що потрібно: Настільні дисплеї");
  expect(body).toContain("Кількість, шт.: 50");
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
