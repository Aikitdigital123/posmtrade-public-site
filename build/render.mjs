// Generates the HTML pages in pages/ from the texts in src/content/.
// Texts are edited in src/content/<lang>.json and src/content/legal/; this file only builds the layout.
// Run by `npm run dev` and `npm run build` automatically.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { agentIcons } from "./agent-icons.mjs";
import { icons } from "./icons.mjs";
import { ICON_AR, ICON_TAP, pages3d, standOf, stand3dPage } from "./page3d.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "pages");
const read = (p) => readFileSync(join(root, p), "utf8");
const site = JSON.parse(read("src/content/site.json"));
const langs = ["uk", "cs", "en"];
const t = Object.fromEntries(langs.map((l) => [l, JSON.parse(read(`src/content/${l}.json`))]));

// Directory of each language. Ukrainian is the default at the root; uk/ keeps older links working.
const variants = [
  { lang: "uk", dir: "" },
  { lang: "uk", dir: "uk/" },
  { lang: "cs", dir: "cs/" },
  { lang: "en", dir: "en/" },
];
const pageNames = ["index", "privacy", "terms", ...pages3d];

// A one-letter word (в, з, і, v, s, a, …) never ends a line: it is glued to the next word.
const nb = (s) => String(s).replace(/(?<=^|[\s(«„">])([A-Za-zА-Яа-яІіЇїЄєҐґ]) /gu, "$1\u00a0");
const esc = (s) =>
  nb(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// the served base path: Vite rewrites src="/…" itself, but not data-src
// a picture that loads later still needs a valid src
const EMPTY = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const BASE = process.env.SITE_BASE ?? "/posmtrade-public-site/";
function langSwitch(lang, dir, page) {
  const up = dir ? "../" : "";
  const target = { uk: `${up}${page}.html`, cs: `${up}cs/${page}.html`, en: `${up}en/${page}.html` };
  return langs
    .map((l) => {
      const current = l === lang ? ' aria-current="page"' : "";
      return `<a href="${target[l]}" lang="${l}"${current}>${t[l].label}</a>`;
    })
    .join("");
}

// Order form in the hero: visible at once (Marina 2026-12-10). The site is static, so sending opens the
// visitor's e-mail app with a ready message to the POSMTRADE mailbox (agents' inbox, owner 2026-12-10) (main.js builds the mailto link).
function orderForm(c) {
  const o = c.order;
  // what the client needs: one choice in a select, nothing chosen = "not said" (owner 2026-12-11: a select instead of chips)
  const types = [...c.projects.types.map((t) => t.label), o.other].map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join("");
  // a clear label above every field
  // each field has its own error line, tied to the input (aria-describedby) so a screen reader reads it with the field
  const field = (name, label, attrs, cls = "") =>
    `<label class="order-field${cls}"><span>${esc(label)}</span><input type="text" name="${name}" id="order-${name}" placeholder=" " data-label="${esc(label)}" aria-describedby="order-${name}-err" ${attrs}><small class="order-field-error" id="order-${name}-err" hidden></small></label>`;
  // the same rule as contactOk() in src/core.js, for the browser's own check when the script does not run
  const CONTACT = String.raw`\s*(?:[^\s@]+@[^\s@]+\.[^\s@]{2,}|\+?(?:[\s\(\).\-]*\d){7,15}[\s\(\).\-]*)\s*`;
  // without JavaScript the form posts itself to the same service (the script sends its own data and ignores these)
  const hidden = site.orderFormKey
    ? [["access_key", site.orderFormKey], ["subject", o.subject], ["from_name", o.fromName]].map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join("")
    : "";
  return `<form class="order hero-in" style="--i:4" id="order" data-order data-to="${esc(site.orderEmail)}" data-subject="${esc(o.subject)}" data-required="${esc(o.required)}" data-err-name="${esc(o.errName)}" data-err-contact="${esc(o.errContact)}" data-err-format="${esc(o.errFormat)}" data-sending="${esc(o.sending)}" data-from="${esc(o.fromName)}"${site.orderFormKey ? ` data-key="${esc(site.orderFormKey)}" method="post" action="https://api.web3forms.com/submit"` : ""}>
          ${hidden}
          <div class="order-head">
            <h2 class="order-title">${esc(o.title)}</h2>
            <p class="order-badge"><span class="order-pulse" aria-hidden="true"></span>${esc(o.badge)}</p>
          </div>
          <p class="order-text">${esc(o.text)}</p>
          <div class="order-body">
            <label class="order-field order-select"><span>${esc(o.type)}</span><select name="type" data-label="${esc(o.type)}"><option value="">${esc(o.choose)}</option>${types}</select></label>
            <div class="order-grid">
              ${field("name", `${o.name} *`, 'autocomplete="name" maxlength="100" required')}
              ${field("contact", `${o.contact} *`, `autocomplete="tel" maxlength="120" required pattern="${esc(CONTACT)}" title="${esc(o.errFormat)}"`)}
            </div>
            <details class="order-more">
              <summary><span class="order-plus" aria-hidden="true"></span>${esc(o.more)}</summary>
              <div class="order-grid order-grid-more">
                ${field("qty", o.qty, 'inputmode="numeric" maxlength="12"')}
                <label class="order-field order-wide"><span>${esc(o.note)}</span><textarea name="note" rows="2" maxlength="1000" placeholder=" " data-label="${esc(o.note)}"></textarea></label>
              </div>
            </details>
            <p class="order-error" role="alert" hidden></p>
            <button class="button magnetic order-send" type="submit">${esc(o.send)}<span class="arrow" aria-hidden="true">→</span></button>
            <p class="order-hint"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.5 7h9v7h-9z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg><span>${site.orderFormKey ? `${esc(o.hintService)} <a href="privacy.html#form">${esc(o.hintPrivacy)}</a>` : esc(o.hint)}</span></p>
            <p class="order-call">${esc(o.call)} <a href="tel:${site.office.phone.replace(/[^+\d]/g, "")}">${esc(site.office.phone)}</a></p>
          </div>
          <input class="order-trap" type="checkbox" name="botcheck" tabindex="-1" aria-hidden="true">
          <div class="order-ok" role="status" hidden>
            <span class="order-check" aria-hidden="true"></span>
            <h3>${esc(o.okTitle)}</h3>
            <p>${esc(o.okText)}</p>
            <div class="order-done-actions"><button class="button small ghost" type="button" data-order-again>${esc(o.again)}</button></div>
          </div>
          <div class="order-done" role="status" hidden>
            <span class="order-check" aria-hidden="true"></span>
            <h3>${esc(o.doneTitle)}</h3>
            <p>${esc(o.doneText)} <a href="mailto:${esc(site.orderEmail)}">${esc(site.orderEmail)}</a></p>
            <div class="order-done-actions">
              <button class="button small" type="button" data-order-copy data-done="${esc(c.contact.copied)}">${esc(c.order.copyText)}</button>
              <button class="button small ghost" type="button" data-order-again>${esc(o.again)}</button>
            </div>
          </div>
        </form>`;
}

function header(c, lang, dir, page) {
  const home = page === "index" ? "" : "index.html";
  const links = [
    ["about", c.nav.about],
    ["services", c.nav.services],
    ["projects", c.nav.projects],
    ["process", c.nav.process],
    ["agents", c.nav.agents],
    ["contact", c.nav.contact],
  ]
    .map(([id, label]) => `<a href="${home}#${id}">${esc(label)}</a>`)
    .toSpliced(4, 0, `<a href="3d.html"${pages3d.includes(page) ? ' aria-current="page"' : ""}>${esc(c.nav.stand3d)}</a>`)
    .join("");
  return `
  <a class="skip-link" href="#content">${esc(c.nav.skip)}</a>
  <header class="site-header" data-header>
    <span class="read-progress" aria-hidden="true"></span>
    <a class="brand" href="index.html" aria-label="POSMTRADE — ${esc(c.nav.home)}">
      <img class="brand-full" src="/brand/logo-blue.svg" alt="POSM TRADE" width="168" height="37">
    </a>
    <nav class="main-nav" id="main-nav" aria-label="${esc(c.nav.menu)}">${links}</nav>
    <div class="header-tools">
      <a class="button small order-link" href="${home}#order">${esc(c.order.nav)}</a>
      <nav class="language-switch" aria-label="Language">${langSwitch(lang, dir, page)}</nav>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="main-nav">
        <span class="sr-only">${esc(c.nav.menu)}</span><span></span><span></span>
      </button>
    </div>
  </header>`;
}

function footer(c) {
  return `
  <footer class="site-footer">
    <div class="footer-brand">
      <div><img class="footer-logo" src="/brand/logo-blue.svg" alt="POSM TRADE" width="146" height="32"><p>${esc(c.footer.tagline)}</p></div>
    </div>
    <nav aria-label="Footer">
      <a href="index.html">${esc(c.nav.home)}</a>
      <a href="privacy.html">${esc(c.nav.privacy)}</a>
      <a href="terms.html">${esc(c.nav.terms)}</a>
    </nav>
    <span class="footer-rights">${esc(c.footer.rights)}</span>
  </footer>
  <button class="to-top" type="button" aria-label="${esc(c.footer.toTop)}" title="${esc(c.footer.toTop)}" data-to-top hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
}

// Headings appear word by word: every word sits in a mask and slides up. <em> keeps its gradient.
function words(text, start = 0) {
  const tokens = nb(text).match(/<em>.*?<\/em>|[^ ]+/g) ?? [];
  let i = start;
  return tokens
    .map((tok) => {
      const em = tok.startsWith("<em>");
      const inner = em ? tok.slice(4, -5) : tok;
      return inner
        .split(/ +/)
        .map((w) => `<span class="w"><span class="${em ? "em" : ""}" style="--w:${i++}">${esc(w)}</span></span>`)
        .join(" ");
    })
    .join(" ");
}

// The 3D section shows the flat die-line being cut, printed and turned into a model.
const shelvesPrint = [0, 1, 2, 3]
  .map(
    (i) =>
      `<g style="--p:${3 + i}"><rect x="386" y="${62 + i * 66}" width="130" height="54" rx="2" fill="#dff4fd"/><rect x="386" y="${62 + i * 66}" width="130" height="16" fill="#0b2540"/><rect x="396" y="${67 + i * 66}" width="46" height="6" rx="3" fill="#2cc4f4"/></g>`,
  )
  .join("");
const shelvesCut = [0, 1, 2, 3]
  .map((i) => `<path pathLength="1" style="--c:${3 + i * 0.5}" d="M386 ${62 + i * 66}h130v54H386z"/>`)
  .join("");
const dieline = `
<svg class="dieline-svg" viewBox="0 0 540 430" aria-hidden="true">
  <defs>
    <linearGradient id="dl-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2cc4f4"/><stop offset="1" stop-color="#0a8fd0"/></linearGradient>
    <linearGradient id="dl-top" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d0ff"/><stop offset="1" stop-color="#0779b8"/></linearGradient>
  </defs>
  <g class="dl-print">
    <rect style="--p:0" x="24" y="74" width="84" height="300" rx="2" fill="url(#dl-side)"/>
    <rect style="--p:1" x="120" y="56" width="150" height="318" rx="2" fill="#e6f6fd"/>
    <rect style="--p:2" x="282" y="74" width="84" height="300" rx="2" fill="url(#dl-side)"/>
    ${shelvesPrint}
    <g style="--p:7"><path d="M120 56V34c0-14 12-24 26-24h98c14 0 26 10 26 24v22z" fill="url(#dl-top)"/><circle cx="160" cy="34" r="14" fill="#fff"/><path d="M155 27h6a5 5 0 0 1 0 10h-2v6h-4z" fill="#0a8fd0"/><rect x="184" y="27" width="66" height="7" rx="3.5" fill="#fff"/></g>
    <g style="--p:8" fill="#ffffff66"><circle cx="66" cy="300" r="22"/><circle cx="324" cy="300" r="22"/><rect x="38" y="110" width="56" height="8" rx="4"/><rect x="296" y="110" width="56" height="8" rx="4"/></g>
  </g>
  <g class="dl-cut" fill="none" stroke="#0b2540" stroke-width="2.2" stroke-linejoin="round">
    <path pathLength="1" style="--c:0" d="M24 74h84v300H24z"/>
    <path pathLength="1" style="--c:1" d="M120 56h150v318H120zM120 56V34c0-14 12-24 26-24h98c14 0 26 10 26 24v22"/>
    <path pathLength="1" style="--c:2" d="M282 74h84v300h-84z"/>
    ${shelvesCut}
  </g>
  <g class="dl-fold" fill="none" stroke="#ff7a59" stroke-width="1.6" stroke-dasharray="6 5">
    <path d="M38 74v300M352 74v300M120 74h150M386 78h130M386 144h130M386 210h130M386 276h130"/>
  </g>
  <rect class="dl-laser" x="0" y="0" width="3" height="430" rx="1.5" fill="#ff7a59"/>
  <g class="dl-chip"><rect x="404" y="350" width="112" height="44" rx="22" fill="#0b2540"/><text x="460" y="378" text-anchor="middle">→ 3D</text></g>
</svg>`;

const ICON_PHONE = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>`;
const ICON_MAIL = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>`;

function home(c, lang) {
  const stats = c.stats
    .map(
      (s, i) => `<div class="stat reveal" style="--i:${i}">
        <strong><span data-count="${s.value}">${s.value}</span><em class="suffix">${esc(s.suffix)}</em></strong>
        <span>${esc(s.label)}</span>
      </div>`,
    )
    .join("");
  const services = c.services.items
    .map(
      (s, i) => `<article class="service-card reveal" style="--i:${i % 3}">
        <span class="service-num">${String(i + 1).padStart(2, "0")}</span>
        <div class="service-icon">${icons[s.icon] ?? ""}</div>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>
      </article>`,
    )
    .join("");
  const steps = c.process.steps
    .map(
      (s, i) => `<li class="step reveal" style="--i:${i}">
        <span class="step-num">${String(i + 1).padStart(2, "0")}</span>
        <h3>${esc(s.title)}</h3>
        <p>${esc(s.text)}</p>
      </li>`,
    )
    .join("");
  // About: who we are + why work with us (general, no machine names - owner 2026-11-24)
  const why = c.about.items
    .map(
      (w, i) => `<article class="why-card reveal" style="--i:${i}">
        <span class="why-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
        <h3>${esc(w.title)}</h3>
        <p>${esc(w.text)}</p>
      </article>`,
    )
    .join("");
  const faq = c.faq.items
    .map(
      (f, i) => `<details class="faq-item reveal" style="--i:${i}">
        <summary><span>${esc(f.q)}</span><i aria-hidden="true"></i></summary>
        <p>${esc(f.a)}</p>
      </details>`,
    )
    .join("");
  const points = c.mockup.points.map((p) => `<li>${esc(p)}</li>`).join("");
  const materials = c.materials.map((m) => `<span>${esc(m)}</span>`).join("");
  const auto = c.agents.points
    .map(
      (p, i) => `<article class="auto-card reveal" style="--i:${i}">
        <span class="auto-num">0${i + 1}</span>
        <h3>${esc(p.title)}</h3>
        <p>${esc(p.text)}</p>
      </article>`,
    )
    .join("");
  // What the digital assistants do – by task, never by (internal) name.
  const agents = c.agents.items
    .map(
      // phone (≤ 640 px): all ten as a compact list, the text opens with a tap on the row (.agent-open is hidden on wider screens)
      (a, i) => `<article class="agent-card reveal" style="--i:${i % 5}">
        <div class="agent-face">${agentIcons[a.icon] ?? ""}</div>
        <h3 id="agent-title-${i}">${esc(a.title)}</h3>
        <button class="agent-open" type="button" aria-expanded="false" aria-controls="agent-text-${i}" aria-labelledby="agent-title-${i}"></button>
        <p id="agent-text-${i}">${esc(a.text)}</p>
      </article>`,
    )
    .join("");

  // Delivered projects (optimisation 2026-12-11: the showroom photos and the 3D carousel were the same three stands
  // twice – now one case study each): the in-store render first, then the 3D views (side 3/4, front, back),
  // with arrows, dots and swipe, beside the brief and the facts.
  const sc = c.projects.showcase;
  const VIEWS = ["store", "right", "front", "back"];
  const viewName = (k) => (k === 0 ? sc.store : sc.views[k - 1]);
  const showcase = sc.items
    .map(
      (p, i) => `<article class="case reveal" style="--i:${i}" data-carousel data-speed="${[0.03, -0.025, 0.03][i % 3]}" aria-roledescription="carousel" aria-label="${esc(p.name)} — ${esc(p.type)}">
        <div class="case-art">
          ${VIEWS.map(
            (v, k) =>
              `<img class="case-img${k === 0 ? " is-active is-store" : ""}" ${k === 0 ? 'src="' : `src="${EMPTY}" data-src="${BASE}`}${k === 0 ? "/" : ""}projects/${p.key}-${v}.webp" alt="${esc(p.name)} — ${esc(viewName(k))}" width="${k === 0 ? 800 : 640}" height="${k === 0 ? 1000 : 800}" loading="lazy"${k === 0 ? "" : ' aria-hidden="true"'}>`,
          ).join("")}
          <button class="case-nav case-prev" type="button" aria-label="${esc(sc.prev)}">‹</button>
          <button class="case-nav case-next" type="button" aria-label="${esc(sc.next)}">›</button>
          <div class="case-dots">${VIEWS.map(
            (_v, k) =>
              `<button type="button" class="case-dot${k === 0 ? " is-active" : ""}" aria-label="${esc(viewName(k))}" aria-current="${k === 0}"></button>`,
          ).join("")}</div>
          <span class="case-view" aria-live="polite">${esc(viewName(0))}</span>
        </div>
        <div class="case-info">
          <span class="case-no" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span>
          <h3>${esc(p.name)}</h3>
          <p class="case-type">${esc(p.type)}</p>
          <div class="case-brief">
            <p><b>${esc(sc.labels.task)}</b>${esc(p.task)}</p>
            <p><b>${esc(sc.labels.solution)}</b>${esc(p.solution)}</p>
          </div>
          <dl>
            <div><dt>${esc(sc.labels.size)}</dt><dd>${esc(p.size)}</dd></div>
            <div><dt>${esc(sc.labels.shelves)}</dt><dd>${esc(p.shelves)}</dd></div>
            <div><dt>${esc(sc.labels.date)}</dt><dd>${esc(p.date)}</dd></div>
          </dl>
        </div>
      </article>`,
    )
    .join("");

  // Projects: tabs with the project types (real counts from the project archive) + projects per year.
  const pt = c.projects.types;
  const tabs = pt
    .map(
      (t, i) => `<button class="proj-tab" type="button" role="tab" id="pt-${t.key}" aria-controls="pp-${t.key}" aria-selected="${i === 0}" data-i="${i}">
        <span class="proj-tab-label">${esc(t.label)}</span><span class="proj-tab-count">${esc(t.count)}</span><i class="proj-tab-bar"></i>
      </button>`,
    )
    .join("");
  const panels = pt
    .map(
      (t, i) => `<div class="proj-panel${i === 0 ? " is-active" : ""}" role="tabpanel" tabindex="0" id="pp-${t.key}" aria-labelledby="pt-${t.key}">
        <div class="proj-art">${(icons[t.key === "display" ? "floor" : t.key] ?? "").replaceAll("iso-shadow-", "iso-shadow-p-")}</div>
        <div class="proj-info"><strong class="proj-count">${esc(t.count)}</strong><span class="proj-unit">${esc(c.projects.unit)}</span>
        <h3>${esc(t.label)}</h3><p>${esc(t.text)}</p></div>
      </div>`,
    )
    .join("");
  const years = site.projectsByYear;
  const maxYear = Math.max(...years.map(([, n]) => n));
  const bars = years
    .map(
      ([y, n], i) => `<div class="year" style="--h:${((n / maxYear) * 100).toFixed(1)}%;--i:${i}">
        <span class="year-col"><span class="year-val">${n}</span><span class="year-bar"></span></span><span class="year-label">${y}${i === years.length - 1 ? `<small>${esc(c.projects.partial)}</small>` : ""}</span>
      </div>`,
    )
    .join("");

  // Contact: people from site.json, drawn initials instead of photos; call / write / copy.
  const telHref = (t) => `tel:${t.replace(/[^+\d]/g, "")}`;
  // Marina 2026-12-10: the sales department first (as one highlighted group), then the director, then
  // logistics and accounting (phone only). Everyone sits at the same office address.
  const person = (p, i) => {
    const name = p.name[lang];
    const initials = name
      .split(/\s+/)
      .map((w) => [...w][0])
      .join("");
    return `<article class="person reveal" style="--i:${i}">
        <div class="person-avatar" aria-hidden="true"><span>${esc(initials)}</span></div>
        <div class="person-body">
          <h3>${esc(name)}</h3>
          ${p.role ? `<p class="person-role">${esc(p.role[lang])}</p>` : ""}
          <a class="person-line" href="${telHref(p.phone)}">${ICON_PHONE}${esc(p.phone)}</a>
          <span class="person-line"><a href="mailto:${esc(p.email)}">${ICON_MAIL}${esc(p.email)}</a>
            <button class="copy" type="button" data-copy="${esc(p.email)}" data-done="${esc(c.contact.copied)}" aria-label="${esc(c.contact.copy)}: ${esc(p.email)}">${esc(c.contact.copy)}</button></span>
          <div class="person-actions">
            <a class="button small" href="${telHref(p.phone)}">${esc(c.contact.call)}</a>
            <a class="button small ghost" href="mailto:${esc(p.email)}">${esc(c.contact.write)}</a>
          </div>
        </div>
      </article>`;
  };
  const address = esc(site.office.address[lang]);
  const sales = site.people.filter((p) => p.group === "sales").map(person).join("");
  const others = site.people.filter((p) => p.group !== "sales").map(person).join("");
  const departments = site.departments
    .map(
      (d) => `<div class="dept reveal">
          <h3>${esc(c.contact[d.key])}</h3>
          <a class="person-line" href="${telHref(d.phone)}">${ICON_PHONE}${esc(d.phone)}</a>
          <p class="dept-address">${address}</p>
        </div>`,
    )
    .join("");
  const contacts = `<div class="contact-group reveal">
        <div class="contact-group-head"><h3>${esc(c.contact.sales)}</h3><p>${address}</p></div>
        <div class="people">${sales}</div>
      </div>
      <div class="contact-more">${others}<div class="depts">${departments}</div></div>`;

  return `
  <main id="content">
    <section class="hero hero-light">
      <div class="hero-bg" aria-hidden="true"><span class="hero-glow"></span><span class="hero-grid-lines"></span></div>
      <div class="hero-copy">
        <p class="eyebrow hero-in" style="--i:0">${c.hero.eyebrow
          .split(" · ")
          .map((t) => `<span class="eb-seg">${esc(t)}</span>`)
          .join("")}</p>
        <h1 class="split">${words(c.hero.title)}</h1>
        <p class="lead hero-in" style="--i:3">${esc(c.hero.lead)}</p>
        <a class="button button-3d hero-3d-phone" href="3d.html">${ICON_AR}<span>${esc(c.stand3d.phoneCta)}<small>${esc(c.stand3d.phoneSub)}</small></span>${ICON_TAP}</a>
        ${orderForm(c)}
      </div>
      <div class="hero-visual">
        <a class="button button-3d hero-3d" href="3d.html">${ICON_AR}<span>${esc(c.stand3d.cta)}<small>${esc(c.stand3d.heroPhone)}</small></span>${ICON_TAP}</a>
        <div class="stand-stage" data-stand3d>
          <div class="stand3d" aria-hidden="true"></div>
          <ol class="stand-steps" aria-hidden="true">${c.hero.steps.map((t, i) => `<li><span>${i + 1}/${c.hero.steps.length}</span>${esc(t)}</li>`).join("")}</ol>
          <span class="chip chip-1" aria-hidden="true">3D</span>
          <span class="chip chip-2" aria-hidden="true">CMYK</span>
          <span class="chip chip-3" aria-hidden="true">✓</span>
          <div class="stand-controls">
            <div class="stand-dots" role="group" aria-label="${esc(c.hero.stepsLabel)}">${c.hero.steps.map((t, i) => `<button class="stand-dot" type="button" data-step="${i}" aria-label="${i + 1}/${c.hero.steps.length}: ${esc(t)}">${i + 1}</button>`).join("")}</div>
            <div class="stand-row">
              <button class="stand-play" type="button" aria-pressed="false" aria-label="${esc(c.hero.pause)}" data-pause="${esc(c.hero.pause)}" data-play="${esc(c.hero.play)}"></button>
              <button class="stand-toggle" type="button" data-apart="${esc(c.hero.apart)}" data-together="${esc(c.hero.together)}">${esc(c.hero.apart)}</button>
            </div>
          </div>
        </div>
        <p class="stand-demo">${esc(c.hero.demo)}</p>
      </div>
    </section>

    <section class="stats" aria-label="POSMTRADE">${stats}</section>

    <section class="section about" id="about">
      <div class="section-heading reveal">
        <p class="eyebrow">${esc(c.about.eyebrow)}</p>
        <h2 class="split">${words(c.about.title)}</h2>
        <p class="section-intro">${esc(c.about.intro)}</p>
      </div>
      <div class="why-grid bento">
        <figure class="bento-photo reveal">
          <img src="/projects/bobsnail-store.webp" alt="Bob Snail" width="800" height="1000" loading="lazy">
          <figcaption>${esc(c.about.card)}</figcaption>
        </figure>
        ${why}
        <a class="bento-cta reveal" href="#projects"><span>${esc(c.about.more)}</span><span class="arrow" aria-hidden="true">→</span></a>
      </div>
    </section>

    <section class="showroom" id="showroom" data-showroom>
      <div class="showroom-head reveal">
        <p class="eyebrow">${esc(c.showroom.eyebrow)}</p>
        <h2 class="split">${words(c.showroom.title)}</h2>
        <p>${esc(c.showroom.text)}</p>
      </div>
      <p class="cases-hint reveal">${esc(sc.title)} · ${esc(sc.hint)}</p>
      <div class="cases-grid" id="cases-grid" tabindex="0" role="group" aria-label="${esc(sc.title)}">${showcase}</div>
        <div class="cases-nav" data-cases-nav>
          <button class="cases-step cases-back" type="button" aria-label="${esc(sc.prevCase)}" aria-controls="cases-grid"><span aria-hidden="true">←</span></button>
          <p class="cases-count" aria-live="polite"><b>1</b> / ${sc.items.length}</p>
          <span class="cases-dots" aria-hidden="true">${sc.items.map((_p, k) => `<i${k === 0 ? ' class="is-on"' : ""}></i>`).join("")}</span>
          <button class="cases-step cases-fwd" type="button" aria-label="${esc(sc.nextCase)}" aria-controls="cases-grid"><span aria-hidden="true">→</span></button>
        </div>
    </section>

    <section class="section" id="services">
      <div class="section-heading reveal">
        <p class="eyebrow">${esc(c.services.eyebrow)}</p>
        <h2 class="split">${words(c.services.title)}</h2>
        <p class="section-intro">${esc(c.services.intro)}</p>
      </div>
      <div class="service-grid" id="service-grid" data-services>${services}</div>
      <div class="services-more">
        <button class="button ghost services-toggle" type="button" aria-controls="service-grid" aria-expanded="false" data-more="${esc(c.services.more)}" data-less="${esc(c.services.less)}">${esc(c.services.more)}</button>
      </div>
    </section>

    <section class="section" id="projects">
      <div class="section-heading reveal">
        <p class="eyebrow">${esc(c.projects.eyebrow)}</p>
        <h2 class="split">${words(c.projects.title)}</h2>
        <p class="section-intro">${esc(c.projects.intro)}</p>
      </div>
      <div class="proj reveal" data-projects>
        <div class="proj-tabs" role="tablist">${tabs}</div>
        <div class="proj-stage">${panels}</div>
      </div>
      <div class="years reveal">
        <div class="years-head"><h3>${esc(c.projects.yearsTitle)}</h3><span>${esc(c.projects.yearsNote)}</span></div>
        <div class="years-chart">${bars}</div>
      </div>
    </section>

    <div class="marquee" aria-hidden="true"><div class="marquee-track">${materials}${materials}</div></div>

    <section class="section" id="process">
      <div class="section-heading reveal">
        <p class="eyebrow">${esc(c.process.eyebrow)}</p>
        <h2 class="split">${words(c.process.title)}</h2>
      </div>
      <ol class="steps" data-steps><li class="steps-line" role="presentation" aria-hidden="true"><span></span></li>${steps}</ol>
    </section>

    <section class="section mockup" id="mockup">
      <div class="mockup-copy reveal">
        <p class="eyebrow">${esc(c.mockup.eyebrow)}</p>
        <h2 class="split">${words(c.mockup.title)}</h2>
        <p>${esc(c.mockup.text)}</p>
        <ul class="check-list">${points}</ul>
        <a class="button button-3d" href="3d.html">${ICON_AR}<span>${esc(c.stand3d.cta)}</span>${ICON_TAP}</a>
        <p class="mockup-3d-note">${esc(c.stand3d.mockupNote)}</p>
      </div>
      <div class="mockup-stage reveal">${dieline}</div>
    </section>

    <section class="section automation" id="agents">
      <div class="section-heading reveal">
        <p class="eyebrow">${esc(c.agents.eyebrow)}</p>
        <h2 class="split">${words(c.agents.title)}</h2>
        <p class="section-intro">${esc(c.agents.intro)}</p>
        <p class="proven-badge"><span aria-hidden="true">✓</span>${esc(c.agents.proven)}</p>
      </div>
      <div class="agent-grid" id="agent-grid">${agents}</div>
      <div class="services-more agents-more">
        <button class="button ghost agents-toggle" type="button" aria-controls="agent-grid" aria-expanded="false" data-more="${esc(c.agents.more)}" data-less="${esc(c.agents.less)}">${esc(c.agents.more)}</button>
      </div>
      <div class="agents-cta reveal">
        <div><h3>${esc(c.agents.cta.title)}</h3><p>${esc(c.agents.cta.text)}</p></div>
        <a class="button" href="#contact">${esc(c.agents.cta.button)}<span class="arrow" aria-hidden="true">→</span></a>
      </div>
      <h3 class="principles-title reveal split">${words(c.agents.principlesTitle)}</h3>
      <div class="auto-grid">${auto}</div>
      <p class="auto-note reveal">${esc(c.agents.dataNote)}
        <a href="privacy.html">${esc(c.agents.privacyLink)}</a> · <a href="terms.html">${esc(c.agents.termsLink)}</a></p>
    </section>

    <section class="section faq" id="faq">
      <div class="section-heading reveal">
        <p class="eyebrow">${esc(c.faq.eyebrow)}</p>
        <h2 class="split">${words(c.faq.title)}</h2>
      </div>
      <div class="faq-list">${faq}</div>
    </section>

    <section class="section contact" id="contact">
      <!-- one banner instead of two (2026-12-11): «have a product to show?» + the order button sit in the contact head -->
      <div class="contact-card reveal">
        <div class="contact-card-text">
          <p class="eyebrow">${esc(c.contact.eyebrow)}</p>
          <h2 class="split">${words(c.contact.title)}</h2>
          <p>${esc(c.contact.text)}</p>
        </div>
        <div class="cta-band">
          <h3>${esc(c.cta.title)}</h3>
          <p>${esc(c.cta.text)}</p>
          <a class="button magnetic" href="#order">${esc(c.cta.button)}<span class="arrow" aria-hidden="true">→</span></a>
        </div>
      </div>
      ${contacts}
    </section>
  </main>`;
}

function legal(lang, page) {
  return `
  <main class="document" id="content">
    <div class="document-inner reveal">${read(`src/content/legal/${lang}-${page}.html`)}</div>
  </main>`;
}

// SITE_URL: the public address in links, share previews, QR codes and the sitemap (another hosting = build/hosting.mjs)
const SITE = process.env.SITE_URL ?? "https://posmtrade.com/";
// GitHub Pages sends no security headers we can set, so the policy travels in the page (frame-ancestors cannot);
// the only outside address is the order form service. style 'unsafe-inline': the SVG drawings carry style attributes.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' https://api.web3forms.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://api.web3forms.com mailto:",
].join("; ");
const OG_LOCALE = { uk: "uk_UA", cs: "cs_CZ", en: "en_GB" };
// structured data: only facts the site already shows (name, address, phone, order e-mail, logo); no rich-result type promised
const organization = (lang) =>
  JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "POSMTRADE",
    alternateName: "POSM TRADE",
    url: SITE,
    logo: `${SITE}logo.png`,
    email: site.orderEmail,
    telephone: site.office.phone,
    address: { "@type": "PostalAddress", streetAddress: "вул. С. Зулінського, 30", addressLocality: "Вінниця", postalCode: "21022", addressCountry: "UA" },
    contactPoint: [{ "@type": "ContactPoint", contactType: "sales", telephone: site.office.phone, email: site.orderEmail, availableLanguage: ["uk", "cs", "en"] }],
  }).replace(/</g, "\\u003c");
const pathOf = (lang, page) => `${lang === "uk" ? "" : `${lang}/`}${page === "index" ? "" : `${page}.html`}`;

function render({ lang, dir }, page) {
  const c = t[lang];
  const up = dir ? "../" : "";
  const is3d = pages3d.includes(page);
  const stand = standOf(c, page); // a stand's own page: the messenger preview names and shows that stand
  const about = (one, all) => (stand ? one.replace("{name}", stand.name) : all);
  const title = is3d ? about(c.stand3d.metaOne, c.stand3d.metaAll) : page === "index" ? c.meta.title : `${c.nav[page]} — POSMTRADE`;
  // ?v= = the picture's own fingerprint: messengers keep an old preview per address, a new picture gets a new address
  const shareFile = `og/${is3d ? `${page}-` : ""}${lang}.jpg`;
  const share = `${SITE}${shareFile}?v=${createHash("sha1").update(readFileSync(join(root, `public/${shareFile}`))).digest("hex").slice(0, 8)}`;
  // three.js reads the pictures inside a 3D file through blob: addresses
  const policy = is3d ? CSP.replace("img-src 'self'", "img-src 'self' blob:").replace("connect-src 'self'", "connect-src 'self' blob:") : CSP;
  const description =
    is3d ? about(c.stand3d.shareOne, c.stand3d.shareAll) : page === "index"
      ? c.meta.description
      : (read(`src/content/legal/${lang}-${page}.html`).match(/<p class="lead">([^<]+)<\/p>/)?.[1] ?? c.meta.description);
  const alternates = langs
    .map((l) => `<link rel="alternate" hreflang="${l}" href="${SITE}${pathOf(l, page)}">`)
    .join("\n  ");
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${process.env.SITE_PREVIEW ? '<meta name="robots" content="noindex, nofollow">\n  ' : ""}<meta name="description" content="${esc(description)}">
  ${(site.googleSiteVerification || []).map((t) => `<meta name="google-site-verification" content="${esc(t)}">\n  `).join("")}<link rel="canonical" href="${SITE}${pathOf(lang, page)}">
  ${alternates}
  <link rel="alternate" hreflang="x-default" href="${SITE}${pathOf("uk", page)}">
  <meta property="og:url" content="${SITE}${pathOf(lang, page)}">
  <meta name="theme-color" content="#0a8fd0">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="POSMTRADE">
  <meta property="og:locale" content="${OG_LOCALE[lang]}">
  ${langs.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${OG_LOCALE[l]}">`).join("\n  ")}
  <meta property="og:image" content="${share}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:secure_url" content="${share}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:alt" content="${esc(is3d ? title : c.meta.title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${share}">
  <meta name="twitter:image:alt" content="${esc(is3d ? title : c.meta.title)}">
  <meta name="application-name" content="POSMTRADE">
  <meta name="apple-mobile-web-app-title" content="POSMTRADE">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <meta http-equiv="Content-Security-Policy" content="${policy}">
  ${page === "index" ? `<script type="application/ld+json">${organization(lang)}</script>` : ""}
  <title>${esc(title)}</title>
  <link rel="icon" type="image/png" href="${site.logo}">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <script type="module" src="${up}../src/main.js"></script>${is3d ? `
  <script type="module" src="${up}../src/page3d.js"></script>` : ""}
</head>
<body class="page-${page}${is3d && page !== "3d" ? " page-3d" : ""}">
  ${header(c, lang, dir, page)}
  ${is3d ? stand3dPage({ c, page, url: SITE + pathOf(lang, page), host: SITE.replace(/^https:\/\/|\/$/g, ""), phone: site.office.phone, esc, words }) : page === "index" ? home(c, lang) : legal(lang, page)}
  ${footer(c)}
</body>
</html>
`;
}

rmSync(out, { recursive: true, force: true });
const inputs = [];
for (const v of variants) {
  for (const page of pageNames) {
    const file = join(out, v.dir, `${page}.html`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, render(v, page));
    inputs.push(file);
  }
}
writeFileSync(join(out, "inputs.json"), JSON.stringify(inputs, null, 2));
// sitemap of the canonical addresses (the uk/ copies point their canonical at the root, so they are left out); a preview copy has none
if (!process.env.SITE_PREVIEW) {
  const urls = langs.flatMap((l) => pageNames.map((p) => [l, p]));
  const entry = ([l, p]) =>
    `  <url>\n    <loc>${SITE}${pathOf(l, p)}</loc>\n${langs.map((a) => `    <xhtml:link rel="alternate" hreflang="${a}" href="${SITE}${pathOf(a, p)}"/>`).join("\n")}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${pathOf("uk", p)}"/>\n  </url>`;
  writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.map(entry).join("\n")}\n</urlset>\n`);
}
console.log(`render: ${inputs.length} pages → pages/`);
