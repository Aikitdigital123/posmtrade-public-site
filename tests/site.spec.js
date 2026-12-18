// End-to-end checks of the built site, on desktop and on a phone (see playwright.config.js).
import { expect, test } from "@playwright/test";

// never open the computer's mail app from a test (Firefox/WebKit on macOS hand mailto: links to Mail)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => (window.__noMailApp = true));
});

const LANGS = [
  { dir: "", lang: "uk", menu: "Проєкти", copied: "Скопійовано" },
  { dir: "cs/", lang: "cs", menu: "Projekty", copied: "Zkopírováno" },
  { dir: "en/", lang: "en", menu: "Projects", copied: "Copied" },
];
const PAGES = ["index.html", "privacy.html", "terms.html"];
const SECTIONS = ["about", "services", "projects", "process", "mockup", "agents", "contact"];

// Collects page errors and console errors during a test.
function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test.describe("public URLs (Google OAuth + e-mail footer)", () => {
  for (const dir of ["", "uk/", "cs/", "en/"]) {
    for (const page of PAGES) {
      test(`${dir}${page} loads without errors`, async ({ page: p }) => {
        const errors = watchErrors(p);
        const res = await p.goto(`${dir}${page}`);
        expect(res.status()).toBe(200);
        await expect(p.locator("h1")).toHaveCount(1);
        await expect(p.locator("footer a[href='privacy.html']")).toBeVisible();
        await p.waitForTimeout(300);
        expect(errors).toEqual([]);
      });
    }
  }
});

for (const L of LANGS) {
  test.describe(`home page ${L.lang}`, () => {
    test("right language, title and every section present", async ({ page }) => {
      await page.goto(L.dir);
      await expect(page.locator("html")).toHaveAttribute("lang", L.lang);
      await expect(page).toHaveTitle(/POSMTRADE/);
      for (const id of SECTIONS) await expect(page.locator(`#${id}`)).toHaveCount(1);
    });

    test("no horizontal scrolling", async ({ page }) => {
      await page.goto(L.dir);
      for (const y of [0, 1500, 3000, 6000, 99999]) {
        await page.evaluate((y) => window.scrollTo(0, y), y);
        const [sw, w] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
        expect(sw).toBeLessThanOrEqual(w);
      }
    });

    test("menu links lead to existing sections", async ({ page }) => {
      await page.goto(L.dir);
      const hrefs = await page.locator(".main-nav a").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
      // the 3D item is its own page (owner 2026-12-18), the rest are sections of this one
      expect(hrefs.filter((h) => !h.startsWith("#"))).toEqual(["3d.html"]);
      expect(hrefs.filter((h) => h.startsWith("#")).map((h) => h.slice(1))).toEqual(SECTIONS.filter((s) => s !== "mockup"));
      await expect(page.locator(".main-nav")).toContainText(L.menu);
    });

    test("language switch points to the same page in each language", async ({ page }) => {
      await page.goto(L.dir);
      const links = page.locator(".language-switch a");
      await expect(links).toHaveCount(3);
      await expect(page.locator(`.language-switch a[lang="${L.lang}"]`)).toHaveAttribute("aria-current", "page");
    });
  });
}

test.describe("header", () => {
  test("logo always: the whole POSM TRADE logo, on a phone too (no order button there, owner 2026-12-11)", async ({ page }) => {
    await page.goto("");
    await page.waitForTimeout(1500);
    const logo = page.locator(".brand-full");
    await expect(logo).toBeVisible();
    const b = await logo.boundingBox();
    expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize().width);
  });
});

test.describe("menu", () => {
  test("desktop: pill follows the hovered item", async ({ page, isMobile }) => {
    test.skip(isMobile, "desktop only");
    await page.goto("");
    const item = page.locator(".main-nav a").nth(2);
    await item.hover();
    await page.waitForTimeout(600);
    const [pill, link] = await Promise.all([
      page.locator(".nav-pill").boundingBox(),
      item.boundingBox(),
    ]);
    expect(Math.abs(pill.x - link.x)).toBeLessThan(2);
    expect(Math.abs(pill.width - link.width)).toBeLessThan(2);
  });

  test("mobile: full-screen menu opens, scrolls to a section and closes", async ({ page, isMobile }) => {
    test.skip(!isMobile, "mobile only");
    await page.goto("");
    for (const y of [0, 2500]) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.locator(".menu-toggle").click();
      await page.waitForTimeout(700);
      const box = await page.locator(".main-nav").boundingBox();
      const vw = page.viewportSize();
      expect(box.width).toBeGreaterThanOrEqual(vw.width - 1);
      expect(box.height).toBeGreaterThanOrEqual(vw.height - 1);
      await page.locator(".main-nav a[href='#contact']").click();
      await expect(page.locator(".main-nav")).not.toHaveClass(/is-open/);
      // smooth scrolling over a long page takes a moment
      await expect
        .poll(() => page.locator("#contact").evaluate((el) => Math.abs(el.getBoundingClientRect().top)), { timeout: 5000 })
        .toBeLessThan(120);
    }
    await page.locator(".menu-toggle").click();
    await page.keyboard.press("Escape");
    await expect(page.locator(".main-nav")).not.toHaveClass(/is-open/);
  });
});

test("a reload starts at the top, also after a menu link left a #section in the address", async ({ page }) => {
  await page.goto("#projects");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  await page.reload();
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(new URL(page.url()).hash).toBe("");
});

test("years chart: every bar starts on the same line", async ({ page }) => {
  await page.goto("");
  const years = page.locator(".years");
  await years.scrollIntoViewIfNeeded();
  await page.waitForTimeout(2000);
  const bottoms = await page.locator(".year-bar").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)));
  expect(new Set(bottoms).size).toBe(1);
});

test.describe("3D stand", () => {
  test("comes out of the box and assembles itself, packs up and assembles again with the button", async ({ page }) => {
    test.setTimeout(60_000);
    const errors = watchErrors(page);
    await page.goto("");
    const stage = page.locator("[data-stand3d]");
    await stage.scrollIntoViewIfNeeded(); // on a phone the stand sits below the order form
    await stage.evaluate((s) => s.stand.speed(5)); // the real film takes ~29 s
    await expect.poll(() => stage.evaluate((s) => s.standState().step), { timeout: 5000 }).toBeGreaterThan(0);
    await expect(stage.locator(".stand-steps")).toHaveClass(/is-shown/);
    await expect.poll(() => stage.evaluate((s) => s.standState().introDone), { timeout: 15000 }).toBe(true);
    // the presentation turn, then the captions go
    await expect(stage.locator(".stand-steps")).not.toHaveClass(/is-shown/, { timeout: 8000 });
    const btn = stage.locator(".stand-toggle");
    await btn.click();
    await expect(btn).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => stage.evaluate((s) => s.standState().apart), { timeout: 9000 }).toBeGreaterThan(0.99);
    await btn.click();
    await expect(btn).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => stage.evaluate((s) => s.standState().apart), { timeout: 15000 }).toBeLessThan(0.01);
    expect(errors).toEqual([]);
  });

  test("the whole film stays in the frame and the caption never covers the stand", async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto("");
    const stage = page.locator("[data-stand3d]");
    await stage.scrollIntoViewIfNeeded();
    const dur = await stage.evaluate((s) => s.standState().dur);
    for (let t = 0; t <= dur; t += 0.5) {
      await stage.evaluate((s, sec) => s.stand.at(sec), t);
      const frame = await stage.boundingBox();
      const rects = await stage.locator(".stand3d > div").evaluateAll((els) =>
        els
          .filter((e) => getComputedStyle(e).visibility !== "hidden")
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => ({ x: r.x, y: r.y, r: r.right, b: r.bottom })),
      );
      const all = rects.reduce((m, r) => ({ x: Math.min(m.x, r.x), y: Math.min(m.y, r.y), r: Math.max(m.r, r.r), b: Math.max(m.b, r.b) }), {
        x: 1e9,
        y: 1e9,
        r: -1e9,
        b: -1e9,
      });
      const at = `t=${t.toFixed(1)}`;
      // the empty box is slid out of the picture; the goods fly in from beside it
      const sliding = (t > 7.9 && t < 10.6) || (t >= 23.99 && t < 27.2);
      if (!sliding) {
        expect(all.x, at).toBeGreaterThan(frame.x - 2);
        expect(all.r, at).toBeLessThan(frame.x + frame.width + 2);
      }
      expect(all.y, at).toBeGreaterThan(frame.y - 2);
      expect(all.b, at).toBeLessThan(frame.y + frame.height + 2);
      const cap = await stage.locator(".stand-steps li.is-on").boundingBox();
      if (cap) expect(cap.y + cap.height, at).toBeLessThan(all.y + 4);
    }
  });

  test("a click on a step jumps to it and plays on; pause stops the film and play goes on", async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto("");
    const stage = page.locator("[data-stand3d]");
    await stage.scrollIntoViewIfNeeded();
    const dots = stage.locator(".stand-dot");
    await expect(dots).toHaveCount(7);
    await dots.nth(3).click();
    await expect.poll(() => stage.evaluate((s) => s.standState().step)).toBe(3);
    await expect(dots.nth(3)).toHaveClass(/is-on/);
    await expect(dots.nth(2)).toHaveClass(/is-done/);
    const play = stage.locator(".stand-play");
    await play.click();
    await expect(play).toHaveAttribute("aria-pressed", "true");
    const t1 = await stage.evaluate((s) => s.standState().t);
    await page.waitForTimeout(700);
    expect(await stage.evaluate((s) => s.standState().t)).toBe(t1);
    await play.click();
    await expect(play).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => stage.evaluate((s) => s.standState().t)).toBeGreaterThan(t1 + 0.2);
    await dots.nth(6).click(); // the finished stand
    await expect.poll(() => stage.evaluate((s) => s.standState().apart)).toBe(0);
    expect(errors).toEqual([]);
  });

  test("slow device: the light version keeps every part, only plainer", async ({ page }) => {
    await page.goto("");
    const stage = page.locator("[data-stand3d]");
    await stage.scrollIntoViewIfNeeded();
    await stage.evaluate((s) => s.stand.lite(true));
    await expect(stage).toHaveClass(/is-lite/);
    expect(await stage.evaluate((s) => s.standState().lite)).toBe(true);
    const shadow = await stage.locator(".stand3d > .p-back").first().evaluate((e) => getComputedStyle(e).boxShadow);
    expect(shadow).toBe("none");
    await expect(stage.locator(".stand3d > div")).toHaveCount(await stage.evaluate((s) => s.standState().parts));
  });

  for (const angle of [0, -40, -90, 180]) {
    test(`packed box at ${angle}° every part stays in the frame`, async ({ page }) => {
      await page.goto("");
      const stage = page.locator("[data-stand3d]");
      await stage.scrollIntoViewIfNeeded(); // on a phone the stand sits below the order form
      await stage.evaluate((s, a) => s.stand.pose(a, -12, 1), angle);
      await page.waitForTimeout(100);
      const frame = await stage.boundingBox();
      const boxes = await stage.locator(".stand3d > div").evaluateAll((els) =>
        els
          .filter((e) => getComputedStyle(e).visibility !== "hidden")
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => ({ x: r.x, y: r.y, r: r.right, b: r.bottom })),
      );
      const page_w = page.viewportSize().width;
      for (const b of boxes) {
        expect(b.y).toBeGreaterThan(frame.y - 60); // a little above the frame is fine (no clipping there)
        expect(b.b).toBeLessThan(frame.y + frame.height + 10);
        expect(b.x).toBeGreaterThan(-1);
        expect(b.r).toBeLessThan(page_w + 1);
      }
    });
  }
});

test.describe("projects", () => {
  test("every tab shows its own panel; arrows move between tabs", async ({ page }) => {
    await page.goto("");
    await page.locator("#projects").scrollIntoViewIfNeeded();
    const tabs = page.locator(".proj-tab");
    const n = await tabs.count();
    expect(n).toBe(8);
    for (let i = 0; i < n; i++) {
      await tabs.nth(i).click();
      await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
      await expect(page.locator(".proj-panel.is-active")).toHaveCount(1);
      const id = await tabs.nth(i).getAttribute("aria-controls");
      await expect(page.locator(`#${id}`)).toHaveClass(/is-active/);
    }
    await tabs.nth(0).click();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  });

  test("year chart has 2021–2026", async ({ page }) => {
    await page.goto("");
    await expect(page.locator(".year-label")).toHaveText([/^2021/, /^2022/, /^2023/, /^2024/, /^2025/, /^2026/]);
  });
});

test.describe("contacts", () => {
  test("sales department first (Gergel, Anishchenko), then the director, logistics and accounting", async ({ page }) => {
    await page.goto("");
    const sales = page.locator(".contact-group");
    await expect(sales.locator("h3").first()).toHaveText("Комерційний відділ");
    await expect(sales).toContainText("вул. С. Зулінського, 30, Вінниця, 21022, Україна");
    const team = sales.locator(".person");
    await expect(team).toHaveCount(2);
    await expect(team.nth(0)).toContainText("Володимир Гергель");
    await expect(team.nth(0).locator("a[href='tel:+380674324035']").first()).toBeVisible();
    await expect(team.nth(0).locator("a[href='mailto:v.gergel@branaldi-sv.com']").first()).toBeVisible();
    await expect(team.nth(1)).toContainText("Олександр Аніщенко");
    await expect(team.nth(1).locator(".person-role")).toHaveText("Менеджер");
    await expect(team.nth(1).locator("a[href='tel:+380674101632']").first()).toBeVisible();
    await expect(team.nth(1).locator("a[href='mailto:o.anishchenko@branaldi-sv.com']").first()).toBeVisible();
    // the sales group comes before everyone else on the page
    const director = page.locator(".contact-more .person");
    await expect(director).toContainText("Марина Гиндрюк");
    await expect(director.locator(".person-role")).toHaveText("Директриса");
    await expect(director.locator("a[href='tel:+380674300121']").first()).toBeVisible();
    const before = await page.evaluate(() => {
      const g = document.querySelector(".contact-group");
      const m = document.querySelector(".contact-more");
      return Boolean(g.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(before).toBe(true);
    const depts = page.locator(".dept");
    await expect(depts.nth(0)).toContainText("Логістичний відділ");
    await expect(depts.nth(0).locator("a[href='tel:+380432551038']")).toBeVisible();
    await expect(depts.nth(1)).toContainText("Бухгалтерія");
    await expect(depts.nth(1).locator("a[href='tel:+380673836855']")).toBeVisible();
    await expect(page.locator("#contact")).not.toContainText("Керівниця");
  });

  test("copy button copies the e-mail", async ({ page, context, isMobile }) => {
    test.skip(isMobile, "clipboard permission is a desktop feature");
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("");
    const btn = page.locator(".person .copy").first();
    await btn.click();
    await expect(btn).toHaveText("Скопійовано");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("v.gergel@branaldi-sv.com");
  });
});

test.describe("illustrations", () => {
  test("services: first row only (two cards on a phone), «show all» opens nine detailed 3D drawings, each inside its card", async ({ page, isMobile }) => {
    await page.goto("");
    await page.locator("#services").scrollIntoViewIfNeeded();
    const cards = page.locator(".service-card");
    await expect(cards).toHaveCount(9);
    await expect(page.locator(".service-card:visible")).toHaveCount(isMobile ? 2 : 3);
    const more = page.locator(".services-toggle");
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator(".service-card:visible")).toHaveCount(9);
    await page.locator(".service-card").last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);
    for (const card of await cards.all()) {
      const stage = await card.locator(".service-icon").boundingBox();
      const art = await card.locator(".service-icon svg").boundingBox();
      expect(await card.locator(".service-icon svg").getAttribute("data-iso")).toBeTruthy();
      expect(art.y).toBeGreaterThanOrEqual(stage.y - 1);
      expect(art.y + art.height).toBeLessThanOrEqual(stage.y + stage.height + 1);
      expect(art.x).toBeGreaterThanOrEqual(stage.x - 1);
      expect(art.x + art.width).toBeLessThanOrEqual(stage.x + stage.width + 1);
    }
  });

  test("projects: every type has its own 3D drawing", async ({ page }) => {
    await page.goto("");
    const ids = await page.locator(".proj-panel svg").evaluateAll((s) => s.map((e) => e.getAttribute("data-iso")));
    expect(ids).toEqual(["floor", "table", "figure", "box", "decoration", "pallet", "tray", "cube"]);
  });
});

test.describe("content rules", () => {
  test("assistants: ten drawn task cards, no photos, no internal names, a call to action", async ({ page, isMobile }) => {
    for (const dir of ["", "cs/", "en/"]) {
      await page.goto(dir);
      await expect(page.locator(".agent-card")).toHaveCount(10);
      await expect(page.locator(".agent-card img")).toHaveCount(0);
      await expect(page.locator(".agent-card svg")).toHaveCount(10);
      if (isMobile) {
        // phone (2026-12-11, stage 2): all ten at once as a compact list, texts open with a tap (tests/layout.spec.js)
        await expect(page.locator(".agent-card:visible")).toHaveCount(10);
        await expect(page.locator(".agents-toggle")).toBeHidden();
      } else {
        // desktop: one row only, the rest behind «show all» (owner 2026-12-11)
        await expect(page.locator(".agent-card:visible")).toHaveCount(5);
        await page.locator(".agents-toggle").click();
        await expect(page.locator(".agents-toggle")).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator(".agent-card:visible")).toHaveCount(10);
      }
      const text = await page.locator("#agents").innerText();
      expect(text).not.toMatch(/Галочк|Звітник|Наліпк|Halo[cč]k|Zvitnyk|Nalipk|Maket/u);
      await expect(page.locator(".agents-cta a[href='#contact']")).toBeVisible();
      await expect(page.locator(".proven-badge")).toBeVisible();
    }
  });

  test("recently delivered: three stands, a carousel of real 3D views with their facts", async ({ page }) => {
    await page.goto("");
    const cases = page.locator(".case");
    await expect(cases).toHaveCount(3);
    await cases.first().scrollIntoViewIfNeeded();
    for (const img of await page.locator(".case-img").all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
    }
    await expect(cases.first()).toContainText("477 × 306 × 1575");
    await expect(cases.nth(1)).toContainText("620 × 253 × 1648");
    await expect(cases.nth(2)).toContainText("429 × 265 × 1772");
    const first = cases.first();
    await expect(first.locator(".case-img.is-active")).toHaveCount(1);
    const before = await first.locator(".case-img.is-active").getAttribute("src");
    await first.locator(".case-next").click();
    await expect.poll(() => first.locator(".case-img.is-active").getAttribute("src")).not.toBe(before);
    // the in-store render first, then side / front / back (2026-12-11: showroom and 3D views are one case study)
    await expect(first.locator(".case-img").first()).toHaveAttribute("src", /-store\.webp$/);
    await first.locator(".case-dot").nth(3).click();
    await expect(first.locator(".case-img.is-active")).toHaveAttribute("src", /-back\.webp$/);
  });

  test("about: who we are with six reasons, FAQ opens, call to action leads to the order form", async ({ page }) => {
    await page.goto("");
    await expect(page.locator("#about .why-card")).toHaveCount(6);
    await expect(page.locator(".site-header a[href='#about']").first()).toBeAttached();
    const q = page.locator(".faq-item").first();
    await q.scrollIntoViewIfNeeded();
    await expect(q.locator("p")).toBeHidden();
    await q.locator("summary").click();
    await expect(q.locator("p")).toBeVisible();
    await expect(page.locator(".faq-item")).toHaveCount(7);
    await expect(page.locator(".cta-band a[href='#order']")).toBeVisible();
    await expect(page.locator(".case-brief").first()).toBeVisible();
  });

  test("legal pages name the operator (POSMTRADE) with a contact and a date", async ({ page }) => {
    for (const p of ["privacy.html", "terms.html", "cs/privacy.html", "en/terms.html"]) {
      await page.goto(p);
      const op = page.locator(".legal-operator");
      await expect(op).toContainText("POSMTRADE");
      await expect(op.locator("a[href^='tel:']")).toHaveCount(1);
      await expect(op.locator(".legal-date")).toContainText("2026");
    }
  });

  test("every image has alt text and every button a name", async ({ page }) => {
    await page.goto("");
    const missingAlt = await page.locator("img:not([alt])").count();
    expect(missingAlt).toBe(0);
    // a name from its text, aria-label or the element aria-labelledby points to (the phone assistant rows)
    for (const b of await page.locator("button").all())
      expect(await b.evaluate((e) => e.textContent.trim() || e.getAttribute("aria-label") || document.getElementById(e.getAttribute("aria-labelledby"))?.textContent.trim())).toBeTruthy();
  });
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("all content is visible without animations", async ({ page }) => {
    await page.goto("");
    await page.waitForTimeout(300);
    for (const el of await page.locator(".reveal").all()) {
      expect(Number(await el.evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
    }
    expect(Number(await page.locator("h1 .w > span").first().evaluate((e) => getComputedStyle(e).opacity))).toBe(1);
  });

  test("the stand is shown finished; a step button shows that step at once, no play button", async ({ page }) => {
    await page.goto("");
    const stage = page.locator("[data-stand3d]");
    await stage.scrollIntoViewIfNeeded();
    expect(await stage.evaluate((s) => s.standState().apart)).toBe(0);
    await expect(stage.locator(".stand-play")).toBeHidden();
    await stage.locator(".stand-dot").nth(2).click();
    expect(await stage.evaluate((s) => s.standState().step)).toBe(2);
  });
});

test.describe("back to top", () => {
  test("hidden at the top, appears after scrolling and brings the page back up (phone and desktop)", async ({ page }) => {
    await page.goto("");
    const btn = page.locator("[data-to-top]");
    await expect(btn).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight / 2, behavior: "instant" }));
    await expect(btn).toBeVisible();
    await expect(btn).toHaveAccessibleName(/.+/);
    await btn.click();
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 12000 }).toBeLessThan(5);
    await expect(btn).toBeHidden();
  });

  test("phone: one tap goes up even while the page still glides from a swipe (owner 2026-12-11)", async ({ page, isMobile }) => {
    test.skip(!isMobile, "touch only");
    await page.goto("");
    const btn = page.locator("[data-to-top]");
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight / 2, behavior: "instant" }));
    await expect(btn).toBeVisible();
    // the page is still moving down (as after a swipe) when the button is tapped once
    await page.evaluate(() => window.scrollBy({ top: 2500, behavior: "smooth" }));
    await btn.tap();
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 12000 }).toBeLessThan(5);
  });

  test("phone menu: plain section names, no numbers in front (owner 2026-12-11)", async ({ page, isMobile }) => {
    test.skip(!isMobile, "phone menu");
    await page.goto("");
    await page.locator(".menu-toggle").click();
    const before = await page.locator(".main-nav a").first().evaluate((a) => getComputedStyle(a, "::before").content);
    expect(["none", "normal"]).toContain(before);
  });
});
