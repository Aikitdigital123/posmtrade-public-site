// The page «3D до друку» (owner 2026-12-18): the stand with its artwork, turned in 3D and placed in the shop through the phone
// camera (the plain-board stage was dropped by the owner the same day; <key>-plain.* stay in public/3d, unused). 3d.html is the choice, 3d-<key>.html the link for one stand with its own
// preview in messengers. Files: public/3d/<key>.{glb,usdz,jpg}; texts: `stand3d` in src/content/<lang>.json.
import QRCode from "qrcode";

// a phone camera frame with a box in it: the sign of the 3D page on every button that leads to the camera
export const ICON_AR =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 7.5l4.5 2.5v4.6L12 17l-4.5-2.4V10zM7.5 10l4.5 2.4 4.5-2.4M12 12.4V17M3 8V4.5A1.5 1.5 0 0 1 4.5 3H8M16 3h3.5A1.5 1.5 0 0 1 21 4.5V8M21 16v3.5a1.5 1.5 0 0 1-1.5 1.5H16M8 21H4.5A1.5 1.5 0 0 1 3 19.5V16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// a hand with the finger pressing (owner 2026-12-18: «a thumb that clearly shows it is a button»), at the end of every green camera button
export const ICON_TAP =
  '<svg class="tap" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M22 14a8 8 0 0 1-8 8M18 11v-1a2 2 0 0 0-4 0M14 10V9a2 2 0 0 0-4 0v1M10 9.5V4a2 2 0 0 0-4 0v10M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const STANDS = ["bobsnail", "jacobs", "alpro", "perevoznik", "marsupilami", "sane", "roshen", "gillette"]; // keys of projects.showcase or stand3d.extra (owner decides what is public)
export const pages3d = ["3d", ...STANDS.map((k) => `3d-${k}`)];
// items: the stands of projects.showcase (home page) + `stand3d.extra` = shown only on this page (owner 2026-12-19: the cinema
// figures go to the 3D page only; 2026-12-19 later: the sleigh and the candy box also go to the home showroom); extra items carry key, name, type, size
const item = (c, key) => [...c.projects.showcase.items, ...(c.stand3d.extra ?? [])].find((p) => p.key === key);
export const standOf = (c, page) => (page.startsWith("3d-") ? item(c, page.slice(3)) : null);

function qr(url) {
  const { modules: m } = QRCode.create(url, { errorCorrectionLevel: "M" });
  let d = "";
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return `<path d="${d}" fill="#0b2540"/></svg>`.replace(/^/, `<svg viewBox="0 0 ${m.size + 8} ${m.size + 8}" shape-rendering="crispEdges" role="img" aria-label="§">`);
}

export function stand3dPage({ c, page, url, host, phone, esc, words }) {
  const t = c.stand3d;
  const chosen = standOf(c, page);
  const stand = chosen ?? item(c, STANDS[0]);
  const shareText = chosen ? t.shareOne.replace("{name}", stand.name) : t.shareAll;
  const list = STANDS.map((k) => item(c, k))
    .map((p) => `<a href="3d-${p.key}.html"${p.key === stand.key ? ' aria-current="true"' : ""}><img src="/3d/${p.key}.jpg" alt="" width="480" height="640"><span>${esc(p.name)}</span></a>`)
    .join("");
  // texts the script needs
  const data = { key: stand.key, name: stand.name, url, shareText, hintTitle: t.hintTitle, bannerSub: t.bannerSub, bannerClose: t.bannerClose, loading: t.loading, failed: t.failed, copied: t.copied, drag: t.drag };
  return `
  <main class="stand-page" id="content">
    <div class="stand-head reveal">
      <p class="eyebrow">${esc(c.nav.stand3d)}</p>
      <h1 class="split">${words(t.title)}</h1>
      <p class="section-intro">${esc(t.lead)}</p>
    </div>
    <section class="sp" data-stand-page="${esc(JSON.stringify(data))}" aria-label="${esc(stand.name)}">
      <div class="sp-view" data-view><img src="/3d/${stand.key}.jpg" alt="${esc(stand.name)}" width="480" height="640"><p class="sp-state" role="status" hidden></p></div>
      <div class="sp-side">
        <nav class="sp-list" aria-label="${esc(t.choose)}">${list}</nav>
        <div>
          <h2>${esc(stand.name)}</h2>
          <p class="sp-size">${esc(t.size)}: ${esc(stand.size)}</p>
        </div>
        <p class="sp-about">${esc(t.about)}</p>
        <button class="button ghost sp-turn" type="button" data-turn hidden>${esc(t.turn)}</button>
        <button class="button button-3d sp-place" type="button" data-place hidden>${ICON_AR}<span>${esc(t.place)}</span>${ICON_TAP}</button>
        <p class="sp-other" data-no-ar role="status" hidden>${esc(t.noAr)}</p>
        <p class="sp-other" data-other hidden>${esc(t.other)}</p>
        <ol class="sp-steps" data-steps-ar hidden>${t.steps.map((s) => `<li>${esc(s)}</li>`).join("")}<li data-exit="iphone">${esc(t.exitIphone)}</li><li data-exit="android">${esc(t.exitAndroid)}</li></ol>
        <div class="sp-qr" data-qr hidden>${qr(url).replace("§", esc(t.qrAlt))}<div><h3>${esc(t.pcTitle)}</h3><ol>${t.pcSteps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol></div></div>
        <div class="sp-share"><button class="button ghost" type="button" data-share>${esc(t.share)}</button><p>${esc(t.shareNote)}</p></div>
      </div>
    </section>
    <section class="sp-get">
      <h2>${esc(t.getTitle)}</h2>
      <ol>${t.get.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join("")}</ol>
      <a class="button" href="index.html#order">${esc(t.order)}<span class="arrow" aria-hidden="true">→</span></a>
    </section>
    <section class="sp-safe">
      <h2>${esc(t.safeTitle)}</h2>
      <ul>${t.safe.map((s) => `<li><span>${esc(s).replace("{host}", `<b>${esc(host)}</b>`)}</span></li>`).join("")}</ul>
      <p>${esc(t.safeCall)} <a href="tel:${phone.replace(/[^+\d]/g, "")}">${esc(phone)}</a></p>
    </section>
    <dialog class="sp-hint" data-hint aria-labelledby="sp-hint-title">
      <button class="sp-hint-close" type="button" data-hint-close aria-label="${esc(t.hintClose)}">×</button>
      <svg class="sp-hint-icon" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#e3f4fd"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M9 15h13M9 15l4-4M9 15l4 4M55 15H42M55 15l-4-4M55 15l-4 4" stroke="#0f7a55" stroke-width="3"/><path transform="translate(15.5 21) scale(1.4)" d="M22 14a8 8 0 0 1-8 8M18 11v-1a2 2 0 0 0-4 0M14 10V9a2 2 0 0 0-4 0v1M10 9.5V4a2 2 0 0 0-4 0v10M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" stroke="#0a6fb0" stroke-width="1.9"/></g></svg>
      <h2 id="sp-hint-title">${esc(t.hintTitle)}</h2>
      <p>${esc(t.hintText)}</p>
      <a class="button button-3d" data-go href="#"><img src="/3d/${stand.key}.jpg" alt="">${esc(t.hintGo)}</a>
    </dialog>
  </main>`;
}
