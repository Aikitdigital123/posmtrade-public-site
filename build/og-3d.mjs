// Share images (what a messenger shows with a link), 1200×630 JPEG, one per page and language: the home page (public/og/<lang>.jpg)
// and the «3D до друку» pages (public/og/<page>-<lang>.jpg). Run after a new stand or a text change: node build/og-3d.mjs
// Owner 2026-12-18: the link must look professional in every messenger. A phone shows the picture ~300 px wide (a quarter), so
// every text here is big (≥ 34 px → ≥ 8–9 px on the phone) and there are only three lines of it; the real stands fill their card.
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { ICON_AR, pages3d, standOf, STANDS } from "./page3d.mjs";

const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
const img = (p, type) => `data:${type};base64,${file(p).toString("base64")}`;
const font = (name) => `data:font/woff2;base64,${file(`node_modules/@fontsource-variable/manrope/files/manrope-${name}-wght-normal.woff2`).toString("base64")}`;
const faces = [["cyrillic", "U+0400-04FF"], ["latin", "U+0000-00FF,U+2000-206F"], ["latin-ext", "U+0100-02BA"]]
  .map(([n, range]) => `@font-face{font-family:M;src:url(${font(n)});font-weight:200 800;unicode-range:${range}}`).join("");
const logo = img("public/brand/logo-blue.svg", "image/svg+xml");
const pic = (k, view) => img(`public/projects/${k}-${view}.webp`, "image/webp"); // transparent 640×800 views (projects.showcase)
const ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Symmetric (owner 2026-12-18, «not centred»): WhatsApp, Viber, Signal, Messenger… often cut the preview to a square from its middle,
// so every text sits in the centre column (x 290–910 fits a 630 px square) and a stand stands on each side.
const css = `${faces}*{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;position:relative;overflow:hidden;font-family:M;color:#0b2540;
    background:radial-gradient(ellipse at 50% 42%,#ffffff 0,#f1faff 38%,#d6effc 100%)}
  .mid{position:absolute;left:300px;width:600px;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
  .logo{height:52px;display:block;margin-bottom:34px}
  h1{font-size:var(--h);line-height:1.06;font-weight:800;letter-spacing:-.015em;text-wrap:balance}h1 em{font-style:normal;color:#0a8fd0}
  p{font-size:32px;line-height:1.22;margin-top:20px;color:#28465f;font-weight:650;text-wrap:balance}
  .pill{display:inline-flex;align-items:center;gap:14px;margin-top:32px;padding:15px 30px 15px 24px;border-radius:999px;color:#fff;font-size:32px;font-weight:750}
  .pill svg{width:36px;height:36px;flex:none}.green{background:#0f7a55}.blue{background:#0a6fb0}
  .side{position:absolute;bottom:34px;height:560px;width:270px;display:flex;align-items:flex-end;justify-content:center}
  .side.l{left:22px}.side.r{right:22px}
  .side img{max-height:100%;max-width:100%;object-fit:contain;filter:drop-shadow(0 22px 22px rgba(11,37,64,.22))}
  .tag{position:absolute;top:26px;right:26px;padding:9px 18px;border-radius:999px;background:#0b2540;color:#fff;font-size:24px;font-weight:800;letter-spacing:.06em}`;

function card({ title, size, sub, pill, pillIcon, pillClass, left, right, tag }) {
  return `<style>${css}body{--h:${size}px}</style>
    <div class="side l"><img src="${left}"></div><div class="side r"><img src="${right}"></div>${tag ? `<span class="tag">${tag}</span>` : ""}
    <div class="mid"><img class="logo" src="${logo}"><h1>${title}</h1><p>${sub}</p><span class="pill ${pillClass}">${pillIcon}${pill}</span></div>`;
}

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
async function shot(html, path) {
  await p.setContent(html);
  // the stand pictures have empty margins: cut them away so each stand is as tall as its side
  await p.evaluate(async () => {
    for (const im of document.querySelectorAll(".side img")) {
      await im.decode();
      const c = document.createElement("canvas");
      [c.width, c.height] = [im.naturalWidth, im.naturalHeight];
      const g = c.getContext("2d");
      g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] > 16 && (d[i] < 238 || d[i + 1] < 238 || d[i + 2] < 238)) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
      const o = document.createElement("canvas");
      [o.width, o.height] = [x1 - x0 + 9, y1 - y0 + 9];
      const og = o.getContext("2d");
      og.drawImage(c, x0 - 4, y0 - 4, o.width, o.height, 0, 0, o.width, o.height);
      im.src = o.toDataURL("image/png");
      await im.decode();
    }
  });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path, type: "jpeg", quality: 86 });
}

for (const lang of ["uk", "cs", "en"]) {
  const c = JSON.parse(file(`src/content/${lang}.json`));
  const t = c.stand3d;
  const n = c.stats[0];
  // home page: what we do, the figure that proves it, three real stands
  await shot(
    card({
      title: c.hero.title,
      size: 54,
      sub: c.hero.eyebrow.replace(/ · /g, ", ").replace(/^./, (s) => s.toUpperCase()),
      pill: `${n.value.toLocaleString("cs-CZ").replace(/\s/g, " ")}${n.suffix} ${c.projects.unit}`,
      pillIcon: ICON_CHECK,
      pillClass: "blue",
      left: pic("bobsnail", "right"),
      right: pic("alpro", "right"),
    }),
    `public/og/${lang}.jpg`,
  );
  for (const page of pages3d) {
    const stand = standOf(c, page);
    await shot(
      card({
        title: stand ? stand.name : t.title.replace(/<\/?em>/g, ""),
        size: stand ? 92 : 58,
        sub: t.cta,
        pill: `${t.turn} · AR`,
        pillIcon: ICON_AR.replace(' width="24" height="24"', ""),
        pillClass: "green",
        // one stand: its two sides; the choice page: two of the stands
        left: stand ? pic(stand.key, "right") : pic("bobsnail", "right"),
        right: stand ? pic(stand.key, "front") : pic("jacobs", "right"),
      }),
      `public/og/${page}-${lang}.jpg`,
    );
  }
}
await b.close();
