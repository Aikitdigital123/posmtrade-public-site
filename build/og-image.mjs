// Share images (Open Graph / X card), 1200×630, one per language, made from the site's own hero:
// headline, logo and the 3D stand. Run after `npm run build` with a preview on PORT: node build/og-image.mjs
import { chromium } from "@playwright/test";

const PORT = process.env.PORT ?? 4847;
const b = await chromium.launch();
for (const [lang, dir] of [["uk", ""], ["cs", "cs/"], ["en", "en/"]]) {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await p.goto(`http://localhost:${PORT}/posmtrade-public-site/${dir}`);
  await p.addStyleTag({
    content: `.site-header .main-nav,.site-header .header-tools,.skip-link,.to-top,.hero-copy .order,.hero-copy .lead,.stand-dots,.stand-controls,.stand-steps,.stand-toggle,.stand-play,main>*:not(.hero){display:none!important}
      .site-header{position:absolute;inset:0 auto auto 0;padding:34px 56px;background:none!important;box-shadow:none!important}
      .hero.hero-light{min-height:630px;height:630px;margin:0;padding:96px 56px 40px!important;border-radius:0;grid-template-columns:1.1fr .9fr;align-items:center}
      .hero h1{font-size:4rem!important;max-width:13ch}.hero-visual{position:static!important}.hero .stand-stage{height:560px!important}`,
  });
  await p.evaluate(() => {
    const s = document.querySelector("[data-stand3d]");
    if (s?.stand) s.stand.at(s.standState().dur);
    document.querySelectorAll(".hero-in,.split .w > span").forEach((e) => { e.style.animation = "none"; e.style.opacity = "1"; e.style.transform = "none"; });
  });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `public/og/${lang}.png`, clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await p.close();
}
await b.close();
console.log("og: public/og/{uk,cs,en}.png (then: sips -s format jpeg -s formatOptions 82 → .jpg)");
