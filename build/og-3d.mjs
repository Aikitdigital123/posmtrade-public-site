// Share images of the «3D до друку» pages (what a messenger shows with the link), 1200×630 JPEG, one per page and language.
// Run after a new stand or a text change: node build/og-3d.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { pages3d, standOf, STANDS } from "./page3d.mjs";

const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
const img = (p, type) => `data:${type};base64,${file(p).toString("base64")}`;
const font = (name) => `data:font/woff2;base64,${file(`node_modules/@fontsource-variable/manrope/files/manrope-${name}-wght-normal.woff2`).toString("base64")}`;
const faces = [["cyrillic", "U+0400-04FF"], ["latin", "U+0000-00FF,U+2000-206F"], ["latin-ext", "U+0100-02BA"]]
  .map(([n, range]) => `@font-face{font-family:M;src:url(${font(n)});font-weight:200 800;unicode-range:${range}}`).join("");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ["uk", "cs", "en"]) {
  const c = JSON.parse(file(`src/content/${lang}.json`));
  for (const page of pages3d) {
    const stand = standOf(c, page);
    const shown = stand ? [[`${stand.key}-plain`, c.stand3d.stages[0][0]], [stand.key, c.stand3d.stages[1][0]]] : STANDS.map((k) => [k, ""]);
    await p.setContent(`<style>${faces}*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;display:grid;grid-template-columns:500px 1fr;gap:24px;align-items:center;padding:44px 48px;background:linear-gradient(135deg,#f4fbff,#dff4fd);font-family:M;color:#0b2540}
      .logo{height:44px;margin-bottom:38px}h1{font-size:${stand ? 62 : 54}px;line-height:1.1;font-weight:800}p{font-size:29px;line-height:1.35;margin-top:24px;color:#31506a}
      .r{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:14px;height:100%;background:#fff;border-radius:28px;padding:20px 14px}figure{display:flex;flex-direction:column;min-width:0;min-height:0}figure img{flex:1;min-height:0;width:100%;object-fit:cover}figcaption{text-align:center;font-size:24px;font-weight:700}</style>
      <div><img class="logo" src="${img("public/brand/logo-blue.svg", "image/svg+xml")}"><h1>${stand ? stand.name : c.stand3d.title.replace(/<\/?em>/g, "")}</h1><p>${c.stand3d.cta}</p></div>
      <div class="r">${shown.map(([k, label]) => `<figure><img src="${img(`public/3d/${k}.jpg`, "image/jpeg")}">${label ? `<figcaption>${label}</figcaption>` : ""}</figure>`).join("")}</div>`);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `public/og/${page}-${lang}.jpg`, type: "jpeg", quality: 84 });
  }
}
await b.close();
