# POSMTRADE public site – Agent Guide (Sajtik / Сайтік)

Last verified: 2026-12-11

## 1. Purpose

The public website of POSMTRADE: what the company makes (cardboard displays, stands, POS materials, labels,
packaging, 3D mock-ups) and how its automation works. It is also the **public home page, privacy policy and
terms of use for Google OAuth**, and every agent e-mail footer links to it. Built with **Vite + vanilla
JavaScript**, published by GitHub Pages: <https://aikitdigital123.github.io/posmtrade-public-site/>.

Sajtik (Сайтік) is the agent that makes the changes Marina, Gergel or the owner ask for. Since 2026-11-24 he is an
agent of the POSMTRADE mail system (`~/Projects/posmtrade-stack/mail-orchestrator/docs/SAJTIK.md`): colleagues
e-mail him, he changes a separate git worktree of this repo (branch `sajtik/<thread>`), runs `npm run check` and the
Playwright suite, sends screenshots (`npm run shots`, `build/shots.mjs`) and publishes only after an exact «Так»
(push to `main` → GitHub Actions). Photos from e-mails go through `build/image.py`. The same rules below apply to him
and to anyone working here by hand.

## 1a. Two versions of the site – never mix them (owner 2026-12-11)

| | **Blue = the live site** | **Dark = brandbook 3.0 preview – PAUSED** |
|---|---|---|
| What | current site, light blue, the one Marina prefers | redesign after brandbook 3.0 (graphite + lime) |
| Repository | `Aikitdigital123/posmtrade-public-site`, branch `main` | `Aikitdigital123/posmtrade-public-site-preview`, branch `main` |
| Address | <https://aikitdigital123.github.io/posmtrade-public-site/> | <https://aikitdigital123.github.io/posmtrade-public-site-preview/> (noindex) |
| Local copy | `~/Projects/posmtrade-stack/public-site` (`main`) | worktree `public-site/.worktrees/brandbook3`, branch `redesign-brandbook-3`, remote `preview` |
| Status | every requested change goes here | **paused by Marina (2026-12-11: «Поки нічого не запускаємо»)** – no changes, no deploy, never merged into the blue site |

- Every change somebody asks for (Marina, Gergel, owner, Sajtik's e-mails) goes to the **blue** site only.
- Never push the dark branch to `origin`, never push the blue site to `preview`, never cherry-pick between them
  unless the owner names the exact thing to take over (as on 2026-12-11: logo shape recoloured blue, numbered
  product cards, the stand's «POSM TRADE» topper).
- The dark version is touched again only when the owner says it is un-paused.
- There are no other copies: no third preview address, no `weby` clone.

## 2. Where to change what

| Change | File |
|---|---|
| Any text on the home page (UA / CZ / EN) | `src/content/uk.json`, `cs.json`, `en.json` – **same keys in all three** |
| Contact people (Marina, Gergel), office phone and address, logo path | `src/content/site.json` → `people`, `office` |
| Projects section: types and counts | `projects.types` in the three JSON files; per-year numbers in `site.json` → `projectsByYear` (from `~/Data/Posmtrade/Znalosti/projekty.db`, rows `druh='projekt'`) |
| Privacy policy / terms text | `src/content/legal/<lang>-privacy.html`, `<lang>-terms.html` |
| Colours, fonts, spacing, animations | `src/styles/main.css` (colours are tokens on `:root`) |
| Product illustrations (services cards, projects) | isometric 3D scenes in `build/scenes.mjs` (renderer `build/iso.mjs`), mapped to keys in `build/icons.mjs` (key = `icon` in the JSON). Owner wants them detailed like the 3D stand, never flat schematic icons |
| Automation section (task cards, call to action) | `agents` in the three JSON files; icons in `build/agent-icons.mjs` (key = `icon`) |
| Recently delivered stands (carousel) | `projects.showcase` in the JSON files (`views`, `prev`, `next` = carousel labels); images `public/projects/<key>-right.webp`, `-front.webp`, `-back.webp` (the three views of Макетчик's client sheet 2, cropped, transparent, 640×800 WebP) |
| Operator block of the legal pages | end of `src/content/legal/<lang>-<page>.html` (`legal-operator`) |
| Page layout, sections, die-line drawing | `build/render.mjs` |
| Rotating 3D stand in the hero (owner likes it – keep) | `src/stand3d.js` |
| Behaviour (menu, counters, reveal on scroll) | `src/main.js` |
| Images, favicon, files served as-is | `public/` (referenced as `/name.png`) |

`pages/` and `dist/` are generated – never edit them. A new service card = one more item in `services.items`
in **all three** language files. Ukrainian is the default language (root), CZ in `cs/`, EN in `en/`; `uk/`
is a copy kept for old links.

## 3. How a change is made (every time)

1. `git pull --ff-only` in `~/Projects/posmtrade-stack/public-site`.
2. Change the smallest thing that does what was asked. A text change goes into all three languages
   (translate it yourself; Ukrainian first if Marina wrote in Ukrainian).
3. `npm run check` – builds the site and checks: all 12 public pages exist (OAuth + e-mail footer URLs),
   no broken links, no secrets or private e-mail addresses. It must say `check: OK`.
   Then `npm test` – Playwright tests on desktop and phone (what they cover: `docs/QA.md`). All must pass;
   a new interactive element gets its own test. GitHub runs both again before it deploys.
4. Look at it: `npm run dev` (or a screenshot of `npm run preview`) at desktop and phone width.
5. Commit with a short message saying what changed for the reader of the site, then `git push` to `main`.
   GitHub Actions builds and deploys in about a minute.
6. Verify the live page (`gh run watch` / open the URL; also https://posmtrade.com, updated by the job `own-domain`, §5e) and answer the requester in one or two lines:
   what changed and the link.

Push to `main` only for a change somebody asked for. Bigger redesigns, new pages or anything unclear: show
a preview first and wait for «так / ano / ok».

## 4. Never

- Client names, brands (projects are shown by type and count only – the owner decides if brands may be named), photos of client projects, prices, orders, documents – the site is public.
  Photos of real displays only when the owner confirms the client agreed.
- E-mail addresses other than the contact people in `site.json` (`npm run check` blocks them), tokens, `.env`, logs, internal system details (servers, paths, route keys, how the
  agents are built). **Internal agent names (Галочка, Звітник, Наліпка, … ) are never on the site** (owner 2026-11-23:
  «to jsem vymyslel, ale nejsou pro veřejnost») – the site says what the assistants do, that we supply them to other
  companies and that they are proven in practice; `npm run check` blocks the names.
- Photos of real people. The Конструктерчик/Макетчик avatar is a photo of a real person (a meme) – never on the
  site; Макетчик has a drawn «3D» badge instead.
- Removing or renaming `index.html`, `privacy.html`, `terms.html` (root and `uk/`, `cs/`, `en/`): Google OAuth
  and every agent e-mail depend on them. Changing the meaning of privacy/terms needs the owner.
- Trackers, analytics, cookies, third-party scripts or fonts from CDNs (fonts are bundled from `@fontsource`).
  The only form that sends data is the order form (Marina 2026-12-10): it posts to Web3Forms (`site.orderFormKey`,
  public by design) with the e-mail app as fallback. The form must keep its notice («… service Web3Forms» + link to
  `privacy.html#form`) and the privacy section `#form` in all three languages (tested in `tests/audit.spec.js`);
  any other recipient or service = owner decision and a privacy-text update first.
- Images without a licence we can use. The current P logo (`public/logo.png`) is a downloaded stock icon –
  see `docs/LOGO.md`.

## 5. Quality bar

Professional and modern: animations are smooth and purposeful, respect `prefers-reduced-motion`, work on a
phone (no horizontal scroll, 16 px side gutter) and keep the page light (no heavy libraries without reason).
Texts are short, concrete and correct in all three languages.

## 5a. Visual system «variant D» (owner approved 2026-12-11) – finished, no redesign

Live since 2026-12-11 (commit after tag `pred-variantou-d`). The rules live at the end of `src/styles/main.css`
(block «Variant D – Professional Refinement» + «Final polish»); keep to them in every change:

- Unbounded only for big headings (h1, section h2) and big numbers; small headings (cards, steps, FAQ, assistants)
  are Manrope, never shrunk below the body size; buttons inherit the site font.
- One radius/spacing scale: radius 22 / 12 px, gaps 16 / 24 / 48 px, inner padding 28 px; no box inside a box,
  no outline numerals, no glow under buttons.
- Figures: an open row with hairlines (phone: one per row, number left, label right). About, FAQ and contacts are
  ruled lists, not cards. Products 2 (phone) / 3 (desktop) visible, assistants 5 on desktop, the rest behind «show all»; on a phone the first ten assistants are a compact list whose rows open their text, the rest behind «show all» (owner 2026-12-11, §5c; 25 assistants since 2026-12-18).
- Phone hero: order form first, the 3D stand after it (Marina 2026-12-10, tested in `order.spec.js`).
- Colours, gradients, animations, 3D stand, product drawings, logo and content were not changed by variant D.
- Instant rollback: `git revert <variant D commit>` or redeploy the tag `pred-variantou-d` (previous live version).
  The design study (variants A–D, audit) is the local branch `design-varianty` only.
- All material of this work (audit PDF, variants, final PDF, videos, screenshots, what was done and why) is in
  `~/Data/Posmtrade/Navrhy/web-redesign-D-2026-12-11/` (`README.md` first); Сайтік's history has the entry `owner_published`.

## 5b. Audit 2026-12-11 (Codex AUD-001…012) – what the site now guarantees

Branch `audit-opravy` (on top of `formular-responzivita`); report and evidence in
`~/Data/Posmtrade/Navrhy/web-audit-opravy-2026-12-11/` (`README.md` first).

- Form: own error line per field (`aria-invalid="true"` + `aria-describedby`), focus on the first wrong field,
  contact = e-mail or phone with 7–15 digits (international formats), trimmed values, `maxlength`, one request per
  click (double click / same request within 2 min not sent twice), offline/timeout(15 s)/429/500 → e-mail app with
  the typed fields kept. Automated browsers never open the mail app (`navigator.webdriver` guard) – Firefox/WebKit
  on macOS would otherwise open Mail windows.
- Head of every page: Content-Security-Policy meta (only outside address `api.web3forms.com`; adding any other
  service means changing `CSP` in `build/render.mjs`), referrer policy, Open Graph + X card with share images
  `public/og/<lang>.jpg` (since 2026-12-18 made by `build/og-3d.mjs` together with the 3D pages: headline, «1 800+ projects», the three real stands; `build/og-image.mjs` = the old hero screenshot, unused), Organization JSON-LD on the home pages with
  facts the site already shows. `sitemap.xml` (9 canonical URLs) is generated; robots.txt cannot work under
  `/posmtrade-public-site/` (crawlers read it only at the host root) – needs a custom domain.
- Tests: `npm test` (+ `tests/audit.spec.js` axe WCAG 2.2 AA, form states; `tests/budget.spec.js` size/DOM/LCP/CLS
  lab budgets), `npm run test:cross` (Firefox, WebKit, iPhone), `npm run test:visual:baseline` on the old version then
  `npm run test:visual` (21 full-page screenshots, baselines in the git-ignored `.visual-baseline/`).
- Open decisions (owner/Marina): spam protection beyond the provider's own filter (domain lock = paid plan, hCaptcha =
  third-party script), written client consent for Bob Snail / Jacobs / Alpro, legal name + EDRPOU in the footer.

## 5c. Optimisation 2026-12-11 (branch `optimalizace-webu`, on top of `audit-opravy`) – what to keep

Report, measurements, screenshots and videos: `~/Data/Posmtrade/Navrhy/codex-optimalizace-webu-2026-12-11/` (`README.md` first).

- Delivered projects are shown **once**: case studies in the dark showroom band (`#showroom .cases-grid`), in-store
  render first (`public/projects/<key>-store.webp`), then the 3D views (`-right/-front/-back`, loaded only near the
  screen via `data-src` with the base path), brief and facts; desktop alternating rows, phone a swipe gallery. `#projects`
  keeps the type tabs and the years chart only. New project = one item in `projects.showcase` + its 4 images.
- The «have a product to show?» banner lives inside `#contact .contact-card` (`.cta-band`), not as its own section.
- Under the order form a direct phone line (`order.call` + `site.office.phone`); a thin reading-progress line under the header.
- Nothing animates off screen: the 3D stand, projects timer and materials band stop when they leave the screen (IntersectionObserver
  plus a self-check twice a second for Firefox) – keep this for any new animation loop (`tests/perf.spec.js`). The stand's camera
  plan is computed in an idle moment, scroll work runs at most once per frame.
- CSS was cleaned with `build/audit/css-report.mjs [--fix]` (dead rules, overridden declarations) – run it after layout changes
  and check `npm run test:visual` (baseline from the previous version first).
- Phone page must stay ≥ 15 % shorter than 17 592 px (`tests/layout.spec.js`).
- Stage 2 (same day, `stage-2` report in the same folder, `etapa-2/README.md`):
  - Phone assistants: all ten as rows (icon, name, chevron); `.agent-open` (a button over the row, `aria-labelledby` the
    title) opens the text; it does not exist on tablet/desktop (`display: none`), where nothing changed.
  - Phone showroom: `[data-cases-nav]` under the gallery (back / «1 / 3» + dots / next, keyboard arrows on the focused
    gallery); the gallery keeps sideways swipes to itself (`overscroll-behavior-x: contain`).
  - Phone projects card: drawing beside the number and text (`.proj-stage` 370 px fits the longest type at 320 px in 3 languages).
  - 3D stand: the camera matrix is on the parent `.stand3d` and a face's style is written only when it changes
    (`written[]` in `src/stand3d.js`). Never write per-frame styles that did not change; check with
    `node build/audit/stand-bench.mjs <port>` (CPU ×4, active/inactive) after any change to the stand.
  - Anything moved on every scroll frame must not force a page re-layerize: the reading progress is a scroll-driven
    CSS animation (`animation-timeline: scroll()`, JS fallback writes only visible steps); per-frame custom properties
    are registered non-inherited (`@property --shift`).

## 5d. Page «3D до друку» (owner 2026-12-18)

- `3d.html` (choice) and `3d-<key>.html` (link for one stand, its own messenger preview) in all languages: layout `build/page3d.mjs`,
  behaviour `src/page3d.js`, 3D `src/viewer3d.js` (three.js, loaded only here), styles `src/styles/page3d.css`, texts `stand3d` in the JSON files.
  The menu item replaced «3D-макет»; the home section `#mockup` stays and has a button to the page.
- Two stages: «Спочатку» = plain board (`public/3d/<key>-plain.*`), «Перед друком» = with artwork (`public/3d/<key>.*`).
- New stand: only one that is already public in `projects.showcase`. Printed files come from
  `mail-orchestrator/tools/ar_stojan.py`; plain ones from `build/plain-stand.py` and then `ar_stojan.py` (`<key>-plain`). Add the key to
  `STANDS` in `build/page3d.mjs`, run `node build/og-3d.mjs` (share pictures; also after a text change), then `npm run check` and `npm test`.
- Shelf flaps (owner 2026-12-18, photo in AR): the assembled Dílna models hang the shelves' locking flaps under each shelf in
  front of the back wall – pale tabs seen from below. `ar_stojan.py` removes them (`drop_shelf_flaps`, line «FLAPS» in its output);
  Bob Snail from `Dilna/0626_Display_BobSnail_Stac/render/model_tisk.glb`, Jacobs from `zlata-sada/lab/work/0425_Display_Jacobs/render/model_sales.glb`.
  Look at a low view of every new stand before it goes on the site.
- The tip before the camera (a finger moving the stand – owner 2026-12-18 replaced the yellow «!», it must not look like a warning) and the close button in the iPhone banner
  (title «👆 …», no warning sign) are the owner's decisions – keep them.
- Buttons to the camera are calm green and small, no pulse; the menu item looks like the others (owner 2026-12-18: yellow was too much).
- Owner 2026-12-18 (evening): «Otočit ve 3D» above, the green «Postavit v reálném světě» under it; every green camera button ends with the
  pressing hand `ICON_TAP` (so it reads as a button). Wording never «in your shop»: the buyers are brands and distributors, not shop owners –
  say «in the real world» / «anywhere around you». Under the folding hero stand a small line says it is a demo of the company's product (`hero.demo`).
- Share previews (owner: must look professional in every messenger – iMessage, WhatsApp, Viber, Telegram, Messenger, Signal, LinkedIn, Slack…):
  `build/og-3d.mjs` cuts the white margins off the stand pictures and keeps every text ≥ 32 px (a phone shows the picture at a quarter size), three lines at most; symmetric layout – all text in the centre column x 290–910 (WhatsApp, Viber, Signal, Messenger often crop a square from the middle), a stand on each side (transparent `public/projects/<key>-right/-front.webp`); every `og:image` carries `?v=<sha1 of the file>` so messengers that cache
  previews per address show a new picture; `og:image:type/secure_url/alt`, `twitter:image:alt`; `apple-touch-icon.png` (180, logo on white –
  a transparent icon turns black-cornered on iOS), `icon-192/512.png` + `site.webmanifest`.
- These pages alone allow `blob:` in the security policy (three.js reads pictures inside a 3D file that way).

- Android: if the page was not left within 5 s after the camera button, a question («did the camera not open?») appears; it hides when
  the camera opens later. Never a hard «does not work» – slow phones look the same (audit 2026-12-18).
- `src/core.js` (menu, order form) is imported first and stays independent of the rest; `tests/compat.spec.js` guards old browsers,
  no JavaScript and a broken script.

## 5e. Another hosting under an own domain (Forpsi, prepared 2026-12-18)

- `npm run hosting -- https://www.example.com` → `dist-hosting/` + `dist-hosting.zip`: the same site with that address in links, QR codes,
  share previews and the sitemap, plus `.htaccess` (types of the 3D files, https, caching, security headers), `404.html`, `robots.txt`.
  Upload the CONTENT of the folder including the hidden `.htaccess`; the certificate must work first (the file redirects to https).
- The GitHub address must stay alive: Google OAuth and every agent e-mail footer use it. A push to `main` updates GitHub and (job `own-domain`) posmtrade.com.
- LIVE way since 2026-12-20 (Forpsi has only the domain, no webhosting): https://posmtrade.com = GitHub Pages of the repo
  `Aikitdigital123/posmtrade-com` (local `~/Projects/weby/posmtrade-com`, built copy with `CNAME`, no `.htaccess`).
  **Automatic:** the job `own-domain` in `.github/workflows/pages.yml` runs after every deploy of `main`, builds
  `npm run hosting -- https://posmtrade.com/` and pushes it there (deploy key = secret `POSMTRADE_COM_DEPLOY_KEY`, write
  only to posmtrade-com). So Сайтік / anyone just pushes to `main` as before; step 6 then also checks https://posmtrade.com.
  Never edit posmtrade-com by hand. DNS at Forpsi like gesen.cz: apex A 185.199.108-111.153, `www` CNAME
  `aikitdigital123.github.io` (Forpsi account has 2FA; owner's logged-in Safari is the only way in).
- Main address = https://posmtrade.com (owner 2026-12-20, e3b700c): `build/render.mjs` defaults `SITE_URL` to it, so canonical,
  share previews, QR codes and the sitemap of the github.io copy point there too; agent e-mail footers link there (5 repos).
  Certificate: GitHub/Let's Encrypt, renews itself, https enforced. If it ever stays missing: remove + re-add the custom domain
  (`gh api -X PUT repos/Aikitdigital123/posmtrade-com/pages -F cname=null`, then `-f cname=posmtrade.com`).
  Still to do when the owner can log in to Forpsi: SPF `v=spf1 -all`, `_dmarc` `v=DMARC1; p=reject`, null MX, CAA letsencrypt.org.
- Tests of that build: serve it, then `SITE_BASE=/ SITE_URL=<address>/ SITE_OUT=dist-hosting TEST_PORT=<port> npx playwright test`.

## 6. Source of truth

- Owner's decisions in this file; public-content rules in `SECURITY.md`; OAuth steps in
  `GOOGLE_OAUTH_NEXT_STEPS.md`; plan in `ROADMAP.md`.
- Company facts (what we make, numbers) come from the owner or Marina. Numbers on the site:
  «1 800+ projects since 2021» (owner 2026-12-11; per-year numbers in `site.json`) – update when they say so.
  2026-12-18 (owner: «update all values»): 25 digital assistants (the console registry `mail-orchestrator/src/mail_orchestrator/console/agents.py`
  without the private school assistant and with the company memory), 2026 = 370 projects from the fresh Vizualchik index
  (`~/Data/Posmtrade/Vizual/vizual.db`, built 2026-12-17; `projekty.db` was last rebuilt 2026-11-22); 1 806 in total, so «1 800+» stays.
