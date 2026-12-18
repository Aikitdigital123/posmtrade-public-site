// Share images of the «3D до друку» pages (what a messenger shows with the link), 1200×630 JPEG, one per page and language.
// Run after a new stand or a text change: node build/og-3d.mjs
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { ICON_AR, pages3d, standOf, STANDS } from "./page3d.mjs";

const file = (p) => readFileSync(new URL(`../${p}`, import.meta.url));
const img = (p, type) => `data:${type};base64,${file(p).toString("base64")}`;
const font = (name) => `data:font/woff2;base64,${file(`node_modules/@fontsource-variable/manrope/files/manrope-${name}-wght-normal.woff2`).toString("base64")}`;
const faces = [["cyrillic", "U+0400-04FF"], ["latin", "U+0000-00FF,U+2000-206F"], ["latin-ext", "U+0100-02BA"]]
  .map(([n, range]) => `@font-face{font-family:M;src:url(${font(n)});font-weight:200 800;unicode-range:${range}}`).join("");
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
for (const lang of ["uk", "cs", "en"]) {
  const c = JSON.parse(file(`src/content/${lang}.json`));
  for (const page of pages3d) {
    const stand = standOf(c, page);
    const shown = stand ? [[stand.key, ""]] : STANDS.map((k) => [k, ""]);
    // owner 2026-12-18: a link must look professional in every messenger – whole stand, sharp, name, what it does, the camera sign
    const many = !stand;
    await p.setContent(`<style>${faces}*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;display:grid;grid-template-columns:${many ? "520px" : "600px"} 1fr;gap:32px;align-items:center;padding:48px 56px;background:radial-gradient(circle at 85% 20%,#c9ecfb 0,transparent 55%),linear-gradient(135deg,#f6fcff,#e3f5fd);font-family:M;color:#0b2540;overflow:hidden}
      .logo{height:46px;margin-bottom:40px;display:block}h1{font-size:${many ? 52 : 76}px;line-height:1.05;font-weight:800;letter-spacing:-.01em}p{font-size:30px;line-height:1.3;margin-top:22px;color:#31506a;font-weight:600}
      .pill{display:inline-flex;align-items:center;gap:12px;margin-top:34px;padding:14px 24px;border-radius:999px;background:#0f7a55;color:#fff;font-size:24px;font-weight:700}.pill svg{width:30px;height:30px}
      small{display:block;margin-top:16px;font-size:21px;color:#557089}
      .r{display:flex;justify-content:center;align-items:center;gap:${many ? 18 : 0}px;height:534px;background:#fff;border-radius:32px;padding:${many ? 76 : 44}px 28px 36px;box-shadow:0 24px 60px -30px rgba(11,37,64,.35);position:relative}
      .r img{height:100%;width:0;min-width:0;object-fit:contain;flex:1 1 0}.tag{position:absolute;top:18px;right:18px;padding:8px 16px;border-radius:999px;background:#0b2540;color:#fff;font-size:20px;font-weight:800;letter-spacing:.06em}</style>
      <div><img class="logo" src="${img("public/brand/logo-blue.svg", "image/svg+xml")}"><h1>${stand ? stand.name : c.stand3d.title.replace(/<\/?em>/g, "")}</h1><p>${c.stand3d.cta}</p>
      <span class="pill">${ICON_AR.replace('width="24" height="24"', "")}${c.stand3d.turn} · AR</span><small>${c.stand3d.phoneSub}</small></div>
      <div class="r"><span class="tag">3D</span>${shown.map(([k]) => `<img src="${img(`public/3d/${k}.jpg`, "image/jpeg")}">`).join("")}</div>`);
    // the stand pictures have wide white margins: cut them away so the stand fills its card (also in a small square preview)
    await p.evaluate(async () => {
      for (const im of document.querySelectorAll(".r img")) {
        await im.decode();
        const c = document.createElement("canvas");
        [c.width, c.height] = [im.naturalWidth, im.naturalHeight];
        const g = c.getContext("2d");
        g.drawImage(im, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height).data;
        let [x0, y0, x1, y1] = [c.width, c.height, 0, 0];
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          if (d[i] < 238 || d[i + 1] < 238 || d[i + 2] < 238) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
        }
        const o = document.createElement("canvas");
        [o.width, o.height] = [x1 - x0 + 9, y1 - y0 + 9];
        const og = o.getContext("2d");
        og.fillStyle = "#fff";
        og.fillRect(0, 0, o.width, o.height);
        og.drawImage(c, x0 - 4, y0 - 4, o.width, o.height, 0, 0, o.width, o.height);
        im.src = o.toDataURL("image/png");
        await im.decode();
      }
    });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `public/og/${page}-${lang}.jpg`, type: "jpeg", quality: 84 });
  }
}
await b.close();
