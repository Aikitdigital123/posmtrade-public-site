import { expect, test } from "@playwright/test";

const WIDTHS = [320, 390, 430, 768, 1024, 1440, 1920];
for (const [lang, dir] of [["uk", ""], ["cs", "cs/"], ["en", "en/"]]) {
  for (const w of WIDTHS) {
    test(`${lang} ${w}px`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: w < 600 ? 844 : 900 });
      await page.route("https://api.web3forms.com/**", (r) => r.abort());
      await page.goto(dir);
      await page.evaluate(() => document.fonts.ready);
      // lazy images: walk down once, then back to the top
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
        window.scrollTo(0, 0);
      });
      // every image eager; hidden ones (closed carousel views, «show all») may never load, so wait at most 5 s
      await page.evaluate(() => {
        document.querySelectorAll("img").forEach((i) => (i.loading = "eager"));
        const all = Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))));
        return Promise.race([all, new Promise((r) => setTimeout(r, 5000))]);
      });
      await page.waitForTimeout(400);
      await expect(page).toHaveScreenshot(`${lang}-${w}.png`, {
        fullPage: true,
        mask: [page.locator("[data-stand3d]"), page.locator(".showroom-row"), page.locator(".to-top"), page.locator(".site-header")],
      });
    });
  }
}
