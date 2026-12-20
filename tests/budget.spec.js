// Performance budgets (audit AUD-008), set from the measured baseline of 2026-12-11 + about 10 %:
// HTML 215 kB (44 kB gzip), CSS 82 kB (22 kB gzip), JS 27 kB (11 kB gzip), 2 774 DOM elements, 15 images,
// first load 541 kB desktop / 508 kB phone (uncompressed, page + fonts + images it loads by itself), LCP ~0.15 s and CLS < 0.01 on localhost.
// These are LAB numbers (local server, no network throttling) – they catch growth, they are not field data (CrUX).
import { readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";

const DIST = process.env.SITE_OUT ?? "dist";
const kb = (b) => Math.round(b / 1024);
const size = (file) => { const buf = readFileSync(file); return { raw: kb(buf.length), gz: kb(gzipSync(buf, { level: 9 }).length) }; };

test("file sizes stay within budget", async ({}, info) => {
  test.skip(info.project.name !== "desktop", "files are the same for every profile");
  const assets = readdirSync(`${DIST}/assets`);
  const html = size(`${DIST}/index.html`);
  const css = size(`${DIST}/assets/${assets.find((f) => /^main-.*\.css$/.test(f))}`);
  const js = size(`${DIST}/assets/${assets.find((f) => /^main-.*\.js$/.test(f))}`);
  expect(html.raw, "HTML kB").toBeLessThanOrEqual(242); // +2 showroom cases 2026-12-19 (owner: sleigh, candy box)
  expect(html.gz, "HTML gzip kB").toBeLessThanOrEqual(49);
  expect(css.raw, "CSS kB").toBeLessThanOrEqual(90);
  expect(css.gz, "CSS gzip kB").toBeLessThanOrEqual(25);
  expect(js.raw, "JS kB").toBeLessThanOrEqual(30);
  expect(js.gz, "JS gzip kB").toBeLessThanOrEqual(12);
});

test("home page: DOM size, images, first-load bytes, LCP and CLS within budget (lab)", async ({ page, isMobile }) => {
  await page.route("https://api.web3forms.com/**", (r) => r.abort());
  await page.addInitScript(() => {
    window.__cls = 0;
    window.__lcp = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => (window.__lcp = l.getEntries().at(-1).startTime)).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto("", { waitUntil: "load" });
  await page.waitForTimeout(2500);
  const m = await page.evaluate(() => ({ dom: document.getElementsByTagName("*").length, imgs: document.images.length, lcp: window.__lcp, cls: window.__cls,
    // bytes of the page and everything it loaded by itself (local server: not compressed)
    bytes: [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")].reduce((s, e) => s + e.decodedBodySize, 0) }));
  console.log(`budget ${isMobile ? "mobile" : "desktop"}:`, JSON.stringify({ ...m, kB: kb(m.bytes) }));
  expect(m.dom, "DOM elements").toBeLessThanOrEqual(3350); // +15 assistant cards 2026-12-18 (owner: 25 assistants)
  expect(m.imgs, "images").toBeLessThanOrEqual(29); // +8 lazy views of 2 showroom cases (empty until near the screen) 2026-12-19, +4 Gillette 2026-12-20
  expect(kb(m.bytes), "first-load kB").toBeLessThanOrEqual(isMobile ? 560 : 600);
  expect(m.lcp, "LCP ms (lab)").toBeLessThanOrEqual(1500);
  expect(m.cls, "CLS (lab)").toBeLessThanOrEqual(0.05);
});
