import "@fontsource-variable/manrope";
import "@fontsource-variable/unbounded";
import "./styles/main.css";
import { initStand3d } from "./stand3d.js";

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = window.matchMedia("(pointer: fine)").matches;
document.documentElement.classList.add("js");

// A reload always starts at the top of the page (the browser would otherwise jump back to the old scroll
// position or to the #section left in the address by the menu). A fresh link to a #section still opens it.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
if (performance.getEntriesByType("navigation")[0]?.type === "reload") {
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: "instant" });
}
requestAnimationFrame(() => document.documentElement.classList.add("is-loaded"));

// ---------- Assistants on a phone: a tap on the row opens / closes its text ----------
document.querySelectorAll(".agent-open").forEach((btn) => {
  btn.addEventListener("click", () => {
    const open = btn.getAttribute("aria-expanded") !== "true";
    btn.setAttribute("aria-expanded", String(open));
    btn.closest(".agent-card").classList.toggle("is-open", open);
  });
});

// ---------- Products and assistants: show all / show less ----------
document.querySelectorAll("[data-more]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const grid = document.getElementById(btn.getAttribute("aria-controls"));
    const open = !grid.classList.contains("is-open");
    grid.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? btn.dataset.less : btn.dataset.more;
    if (!open) grid.closest("section").scrollIntoView({ block: "start" });
  });
});

// ---------- Header: shadow, mobile menu ----------
// a safety net for the loops that stop off screen: Firefox under load sometimes misses the "left the screen"
// notice of an IntersectionObserver, so a running loop also checks its element itself about twice a second
const offScreen = (el) => {
  const r = el.getBoundingClientRect();
  return r.bottom < 0 || r.top > window.innerHeight;
};
const header = document.querySelector("[data-header]");
// browsers with scroll-driven animations move it in CSS; elsewhere the script writes it, only when it moves visibly
const readProgress = CSS.supports?.("animation-timeline: scroll()") ? null : header?.querySelector(".read-progress");
let progressShown = -1;
// the scrollable height is measured when the page changes size, not in every scroll event
let maxScroll = 1;
new ResizeObserver(() => (maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight))).observe(document.body);
const toggle = document.querySelector(".menu-toggle");
const nav = document.getElementById("main-nav");
const setMenu = (open) => {
  toggle?.setAttribute("aria-expanded", String(open));
  nav?.classList.toggle("is-open", open);
  document.body.classList.toggle("menu-open", open);
};
toggle?.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
nav?.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));
document.addEventListener("keydown", (e) => e.key === "Escape" && setMenu(false));

// Current section is highlighted in the menu.
const navLinks = [...document.querySelectorAll(".main-nav a")];
const sections = navLinks.map((a) => a.hash && document.querySelector(a.hash)).filter(Boolean);
const sectionSpy = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      navLinks.forEach((a) => a.classList.toggle("is-current", a.hash === `#${e.target.id}`));
      if (!nav?.matches(":hover")) restPill();
    }
  },
  { rootMargin: "-45% 0px -50% 0px" },
);
sections.forEach((s) => sectionSpy.observe(s));

// Desktop menu: a pill slides under the hovered item and rests on the current section.
const pill = document.createElement("span");
pill.className = "nav-pill";
pill.setAttribute("aria-hidden", "true");
nav?.prepend(pill);
const movePill = (a) => {
  if (!a || window.matchMedia("(max-width: 920px)").matches) return void pill.classList.remove("is-on");
  pill.style.width = `${a.offsetWidth}px`;
  pill.style.transform = `translateX(${a.offsetLeft}px)`;
  pill.classList.add("is-on");
};
const restPill = () => movePill(navLinks.find((a) => a.classList.contains("is-current")));
navLinks.forEach((a) => {
  a.addEventListener("pointerenter", () => movePill(a));
  a.addEventListener("focus", () => movePill(a));
});
nav?.addEventListener("pointerleave", restPill);
window.addEventListener("resize", restPill);

// ---------- Reveal on scroll ----------
const revealAll = () => document.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-visible"));
if (reduced) revealAll();
const revealer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-visible");
      revealer.unobserve(entry.target);
      const counter = entry.target.querySelector("[data-count]");
      if (counter) countUp(counter);
    }
  },
  { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
);
document.querySelectorAll(".reveal").forEach((el) => revealer.observe(el));

function countUp(el) {
  const target = Number(el.dataset.count);
  const fmt = (n) => n.toLocaleString(document.documentElement.lang);
  if (reduced) return void (el.textContent = fmt(target));
  const start = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - start) / 1800);
    el.textContent = fmt(Math.round(target * (1 - (1 - p) ** 4)));
    if (p < 1) requestAnimationFrame(step);
    else el.closest(".stat")?.classList.add("is-done");
  };
  requestAnimationFrame(step);
}

// ---------- Hero: 3D stand ----------
const stage = document.querySelector("[data-stand3d]");
if (stage) {
  const stand = initStand3d(stage, { reduced });
  stage.stand = stand; // used by the Playwright tests
  const btn = stage.querySelector(".stand-toggle");
  // The label always says what the button will do next (also when the stand comes apart by itself).
  const label = (apart) => {
    btn.textContent = apart ? btn.dataset.together : btn.dataset.apart;
    btn.setAttribute("aria-pressed", String(apart));
  };
  btn?.addEventListener("click", () => label(stand.toggle()));
  stage.addEventListener("standchange", (e) => btn && label(e.detail.apart));
}

// ---------- Projects: tabs that play by themselves until the visitor picks one ----------
const proj = document.querySelector("[data-projects]");
if (proj) {
  const tabs = [...proj.querySelectorAll(".proj-tab")];
  const panels = [...proj.querySelectorAll(".proj-panel")];
  let current = 0;
  let auto = !reduced;
  let timer = 0;
  let inView = false;
  const DURATION = 4200;
  const show = (i, focus = false) => {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach((t, j) => {
      t.setAttribute("aria-selected", String(j === current));
      t.tabIndex = j === current ? 0 : -1;
    });
    panels.forEach((p, j) => p.classList.toggle("is-active", j === current));
    const row = tabs[current].parentElement;
    if (row.scrollWidth > row.clientWidth + 2) {
      const t = tabs[current];
      row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
    }
    if (focus) tabs[current].focus({ preventScroll: true });
    proj.style.setProperty("--run", "0");
    timer = 0;
  };
  tabs.forEach((t, i) =>
    t.addEventListener("click", () => {
      auto = false;
      proj.classList.add("is-manual");
      show(i);
    }),
  );
  proj.querySelector(".proj-tabs").addEventListener("keydown", (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : d ? current + d : null;
    if (to === null) return;
    e.preventDefault();
    auto = false;
    proj.classList.add("is-manual");
    show(to, true);
  });
  proj.addEventListener("pointerenter", () => proj.classList.add("is-paused"));
  proj.addEventListener("pointerleave", () => proj.classList.remove("is-paused"));
  // the timer runs only while the section is on screen: off screen no frame is drawn at all
  let prev = performance.now();
  let running = false;
  let checks = 0;
  const loop = (now) => {
    if (++checks % 30 === 0 && offScreen(proj)) inView = false;
    if (!auto || !inView) return void (running = false);
    const dt = now - prev;
    prev = now;
    if (!proj.classList.contains("is-paused")) {
      timer += dt;
      proj.style.setProperty("--run", (timer / DURATION).toFixed(3));
      if (timer >= DURATION) show(current + 1);
    }
    requestAnimationFrame(loop);
  };
  const kick = () => {
    if (running || !auto || !inView) return;
    running = true;
    prev = performance.now();
    requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => ((inView = e.isIntersecting), kick())).observe(proj);
  show(0);
}

// ---------- Delivered stands: carousel of the 3D views (arrows, dots, swipe, auto-advance while visible) ----------
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
document.querySelectorAll("[data-carousel]").forEach((c) => {
  const imgs = [...c.querySelectorAll(".case-img")];
  const dots = [...c.querySelectorAll(".case-dot")];
  const label = c.querySelector(".case-view");
  let at = 0;
  let timer = null;
  const go = (k) => {
    at = (k + imgs.length) % imgs.length;
    imgs.forEach((im, j) => {
      im.classList.toggle("is-active", j === at);
      im.toggleAttribute("aria-hidden", j !== at);
    });
    dots.forEach((d, j) => {
      d.classList.toggle("is-active", j === at);
      d.setAttribute("aria-current", String(j === at));
    });
    if (label) label.textContent = dots[at]?.getAttribute("aria-label") || "";
  };
  const stop = () => {
    clearInterval(timer);
    timer = null;
  };
  const start = () => {
    if (still || timer) return;
    timer = setInterval(() => go(at + 1), 3500);
  };
  c.querySelector(".case-prev").addEventListener("click", () => (stop(), go(at - 1)));
  c.querySelector(".case-next").addEventListener("click", () => (stop(), go(at + 1)));
  dots.forEach((d, j) => d.addEventListener("click", () => (stop(), go(j))));
  let x0 = null;
  c.addEventListener("pointerdown", (e) => (x0 = e.clientX));
  c.addEventListener("pointerup", (e) => {
    if (x0 !== null && Math.abs(e.clientX - x0) > 40) (stop(), go(at + (e.clientX < x0 ? 1 : -1)));
    x0 = null;
  });
  c.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") (stop(), go(at + 1));
    if (e.key === "ArrowLeft") (stop(), go(at - 1));
  });
  c.addEventListener("mouseenter", stop);
  new IntersectionObserver(([en]) => (en.isIntersecting ? start() : stop()), { threshold: 0.4 }).observe(c);
  // the 3D views behind the first picture are fetched only when the case comes near the screen
  const later = imgs.filter((im) => im.dataset.src);
  if (later.length) {
    const load = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      later.forEach((im) => (im.src = im.dataset.src));
      load.disconnect();
    }, { rootMargin: "300px 0px" });
    load.observe(c);
  }
});

// ---------- Copy e-mail ----------
document.querySelectorAll("[data-copy]").forEach((b) => {
  const label = b.textContent;
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      b.textContent = b.dataset.done;
      b.classList.add("is-done");
      setTimeout(() => {
        b.textContent = label;
        b.classList.remove("is-done");
      }, 1800);
    } catch {
      window.location.href = `mailto:${b.dataset.copy}`;
    }
  });
});

// ---------- Scroll-driven effects ----------
const steps = document.querySelector("[data-steps]");
const stepLine = steps?.querySelector(".steps-line");
const heroVisual = document.querySelector(".hero-visual");
const marquee = document.querySelector(".marquee-track");
let marqueeX = 0;
let lastScroll = window.scrollY;
let velocity = 0;

function onScroll() {
  const y = window.scrollY;
  // how far down the page the visitor is: a thin line under the header (orientation on a long page)
  if (readProgress) {
    const k = Math.round(Math.min(1, y / maxScroll) * 400) / 400; // 400 steps: under 1 px on a phone, ~5 px on 2560
    if (k !== progressShown) readProgress.style.transform = `scaleX(${(progressShown = k)})`;
  }
  // hysteresis: the compact header is 12 px lower, so one threshold made the page bounce around it (scroll anchoring)
  if (header) header.classList.toggle("is-scrolled", header.classList.contains("is-scrolled") ? y > 2 : y > 32);
  if (!reduced && heroVisual && window.innerWidth > 920 && y < window.innerHeight * 1.2) heroVisual.style.translate = `0 ${y * 0.1}px`;
  else if (heroVisual) heroVisual.style.translate = "";
  // at the very top no menu item is "current"
  if (y < 200) {
    navLinks.forEach((a) => a.classList.remove("is-current"));
    if (!nav?.matches(":hover")) restPill();
  }
  if (steps && stepLine) {
    const r = steps.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (window.innerHeight * 0.7 - r.top) / (r.height || 1)));
    stepLine.style.setProperty("--p", p.toFixed(3));
    steps.querySelectorAll(".step").forEach((s, i, all) => s.classList.toggle("is-active", p >= (i + 0.3) / all.length));
  }
}

// Marquee runs on its own and speeds up / leans with the scroll speed.
// Off screen the loop stops (no frames at all) and starts again when the band comes back into view.
let marqueeVisible = false;
let marqueeRunning = false;
let marqueeHalf = 0;
let marqueeChecks = 0;
function marqueeLoop() {
  if (++marqueeChecks % 30 === 0 && offScreen(marquee)) marqueeVisible = false;
  if (!marqueeVisible) return void (marqueeRunning = false);
  const y = window.scrollY;
  velocity += (y - lastScroll - velocity) * 0.12;
  lastScroll = y;
  marqueeX -= 0.6 + Math.min(14, Math.abs(velocity) * 0.35);
  if (marqueeX <= -marqueeHalf) marqueeX += marqueeHalf;
  marquee.style.transform = `translateX(${marqueeX}px) skewX(${Math.max(-4, Math.min(4, -velocity * 0.25))}deg)`;
  requestAnimationFrame(marqueeLoop);
}
if (marquee && !reduced) {
  new IntersectionObserver(([e]) => {
    marqueeVisible = e.isIntersecting;
    if (!marqueeVisible || marqueeRunning) return;
    marqueeHalf = marquee.scrollWidth / 2; // measured once per entry, not in every frame
    lastScroll = window.scrollY;
    velocity = 0;
    marqueeRunning = true;
    requestAnimationFrame(marqueeLoop);
  }).observe(marquee);
}

// ---------- Pointer effects (desktop only) ----------
if (!reduced && finePointer) {
  // Cards tilt towards the pointer and a soft light follows it.
  document.querySelectorAll(".service-card, .auto-card, .agent-card, .stat, .person").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", `${x * 100}%`);
      card.style.setProperty("--my", `${y * 100}%`);
      card.style.setProperty("--rx", `${(0.5 - y) * 8}deg`);
      card.style.setProperty("--ry", `${(x - 0.5) * 10}deg`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  });

  // Spotlight in the hero background.
  const hero = document.querySelector(".hero");
  hero?.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--sx", `${e.clientX - r.left}px`);
    hero.style.setProperty("--sy", `${e.clientY - r.top}px`);
  });

  // Buttons are pulled slightly towards the pointer.
  document.querySelectorAll(".magnetic, .contact-card .button").forEach((b) => {
    b.addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      b.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.2}px ${(e.clientY - r.top - r.height / 2) * 0.3}px`;
    });
    b.addEventListener("pointerleave", () => (b.style.translate = ""));
  });
}

// at most one pass per frame: scroll events can come several times a frame, each pass measures the process steps
let scrollQueued = false;
const queueScroll = () => {
  if (scrollQueued) return;
  scrollQueued = true;
  requestAnimationFrame(() => {
    scrollQueued = false;
    onScroll();
  });
};
window.addEventListener("scroll", queueScroll, { passive: true });
window.addEventListener("resize", queueScroll);
onScroll();

// ---------- Showroom on a phone: the cases are a sideways gallery – arrows, «1 / 3» and dots under it ----------
{
  const grid = document.getElementById("cases-grid");
  const nav = document.querySelector("[data-cases-nav]");
  if (grid && nav) {
    const cases = [...grid.querySelectorAll(".case")];
    const back = nav.querySelector(".cases-back");
    const fwd = nav.querySelector(".cases-fwd");
    const count = nav.querySelector(".cases-count b");
    const dots = [...nav.querySelectorAll(".cases-dots i")];
    let at = -1;
    // distance between two cases (measured from their boxes; never 0, so the index is always a number)
    const step = () => (cases[1] ? cases[1].getBoundingClientRect().left - cases[0].getBoundingClientRect().left : 0) || grid.clientWidth || 1;
    const show = () => {
      const k = Math.max(0, Math.min(cases.length - 1, Math.round(grid.scrollLeft / step()) || 0));
      if (k === at) return;
      at = k;
      count.textContent = String(k + 1);
      dots.forEach((d, j) => d.classList.toggle("is-on", j === k));
      back.disabled = k === 0;
      fwd.disabled = k === cases.length - 1;
    };
    const goTo = (k) => grid.scrollTo({ left: Math.max(0, Math.min(cases.length - 1, k)) * step(), behavior: still ? "auto" : "smooth" });
    back.addEventListener("click", () => goTo(at - 1));
    fwd.addEventListener("click", () => goTo(at + 1));
    // keyboard on the focused gallery (not inside a case – there the arrows turn the 3D views)
    grid.addEventListener("keydown", (e) => {
      if (e.target !== grid || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      e.preventDefault();
      goTo(at + (e.key === "ArrowRight" ? 1 : -1));
    });
    let queued = false;
    grid.addEventListener("scroll", () => queued || ((queued = true), requestAnimationFrame(() => ((queued = false), show()))), { passive: true });
    show();
  }
}

// ---------- Showroom: columns drift at different speeds while scrolling (parallax), none with reduced motion ----------
{
  const room = document.querySelector("[data-showroom]");
  const items = room ? [...room.querySelectorAll("[data-speed]")] : [];
  if (items.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let ticking = false;
    // phone: the cases are a sideways gallery and do not drift (CSS translate: none) – nothing is written there
    const wide = window.matchMedia("(min-width: 721px)");
    const update = () => {
      ticking = false;
      if (!wide.matches) return;
      const r = room.getBoundingClientRect();
      const t = (window.innerHeight - r.top) / (window.innerHeight + r.height); // 0 -> 1 through the viewport
      if (t < -0.2 || t > 1.2) return;
      for (const el of items) el.style.setProperty("--shift", `${((t - 0.5) * Number(el.dataset.speed) * 1000).toFixed(1)}px`);
    };
    window.addEventListener("scroll", () => ticking || ((ticking = true), requestAnimationFrame(update)), { passive: true });
    update();
  }
}

// Order form: check the two required fields, send through Web3Forms (data-key) or open the e-mail app.
const order = document.querySelector("[data-order]");
const showOrder = (cls) => {
  order.classList.add("is-sent");
  order.querySelector(cls).hidden = false;
};
const openMail = (body) => {
  const href = `mailto:${order.dataset.to}?subject=${encodeURIComponent(order.dataset.subject)}&body=${encodeURIComponent(body)}`;
  order.dataset.mailto = href;
  order.dataset.text = `${order.dataset.subject}\n\n${body}`;
  showOrder(".order-done");
  // automated browsers (tests) never open the computer's mail app: on macOS Firefox/WebKit hand mailto: to Mail
  if (!navigator.webdriver && !window.__noMailApp) window.location.href = href;
};
// contact: an e-mail, or a phone number with 7–15 digits (spaces, dots, dashes, brackets and a leading + allowed)
const contactOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || (/^\+?[\d\s().-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, "")));
const fieldError = (name, msg) => {
  const input = order.querySelector(`[name="${name}"]`);
  const line = order.querySelector(`#order-${name}-err`);
  if (msg) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
  if (line) {
    line.textContent = msg || "";
    line.hidden = !msg;
  }
};
// a field that was marked wrong is re-checked while the visitor corrects it
order?.addEventListener("input", (e) => {
  const n = e.target.name;
  if (!["name", "contact"].includes(n) || !e.target.hasAttribute("aria-invalid")) return;
  const v = e.target.value.trim();
  if (n === "name" ? v.length >= 2 : contactOk(v)) fieldError(n, "");
});
let sending = false;
let lastSent = { body: "", at: 0 };
order?.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (sending) return; // a second click while the first request is on its way does nothing
  const f = new FormData(order);
  const val = (k) => String(f.get(k) || "").replace(/\s+/g, " ").trim();
  const note = String(f.get("note") || "").trim();
  const err = order.querySelector(".order-error");
  const problems = {};
  if (val("name").length < 2) problems.name = order.dataset.errName;
  if (!val("contact")) problems.contact = order.dataset.errContact;
  else if (!contactOk(val("contact"))) problems.contact = order.dataset.errFormat;
  ["name", "contact"].forEach((k) => fieldError(k, problems[k]));
  const wrong = Object.keys(problems);
  if (wrong.length) {
    err.textContent = order.dataset.required;
    err.hidden = false;
    order.querySelector(`[name="${wrong[0]}"]`).focus();
    return;
  }
  err.hidden = true;
  if (f.get("botcheck")) return; // the hidden trap box is ticked only by bots
  const label = (k) => order.querySelector(`[name="${k}"]`).dataset.label.replace("*", "").trim();
  const value = (k) => (k === "note" ? note : val(k));
  const fields = ["name", "contact", "type", "qty", "note"].filter((k) => value(k)).map((k) => [label(k), value(k)]);
  const body = fields.map(([k, v]) => `${k}: ${v}`).join("\n");
  if (!order.dataset.key) return openMail(body);
  // the same request again within two minutes (double tap, back button) is not sent twice
  if (body === lastSent.body && Date.now() - lastSent.at < 120000) return showOrder(".order-ok");
  // offline: straight to the e-mail app (it sends the request once the connection is back)
  if (!navigator.onLine) return openMail(body);
  const btn = order.querySelector(".order-send");
  const btnHtml = btn.innerHTML;
  sending = true;
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  btn.textContent = order.dataset.sending;
  const payload = { access_key: order.dataset.key, subject: order.dataset.subject, from_name: order.dataset.from, ...Object.fromEntries(fields) };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val("contact"))) payload.replyto = val("contact");
  let ok = false;
  try {
    // form data, not JSON: a "simple" request without a CORS preflight (Cloudflare refuses preflights; the MH site does the same)
    const data = new FormData();
    for (const [k, v] of Object.entries(payload)) data.append(k, v);
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: data,
      signal: AbortSignal.timeout(15000),
    });
    ok = res.ok && (await res.json().catch(() => ({}))).success === true;
  } catch {
    ok = false;
  }
  sending = false;
  btn.disabled = false;
  btn.removeAttribute("aria-busy");
  btn.innerHTML = btnHtml;
  // the service refused, is over its limit (429), timed out or the network failed: the e-mail app still gets the request
  // through, and the typed fields stay filled for «fill in again»
  if (!ok) return openMail(body);
  lastSent = { body, at: Date.now() };
  order.reset();
  order.querySelector(".order-more").open = false;
  showOrder(".order-ok");
});

// No e-mail app (often on office PCs): copy the request text, the address is shown next to it.
order?.querySelector("[data-order-copy]").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  const label = b.textContent;
  try {
    await navigator.clipboard.writeText(order.dataset.text);
    b.textContent = b.dataset.done;
    setTimeout(() => (b.textContent = label), 1800);
  } catch {
    let area = order.querySelector(".order-copy-area");
    if (!area) {
      area = Object.assign(document.createElement("textarea"), { className: "order-copy-area", readOnly: true, rows: 5 });
      order.querySelector(".order-done").append(area);
    }
    area.value = order.dataset.text;
    area.select();
  }
});
order?.querySelectorAll("[data-order-again]").forEach((b) => b.addEventListener("click", () => {
  order.classList.remove("is-sent");
  order.querySelectorAll(".order-done, .order-ok").forEach((el) => (el.hidden = true));
  order.querySelector('[name="name"]').focus();
}));

// back to top: appears after one screen of scrolling, on phone and desktop
const toTop = document.querySelector("[data-to-top]");
if (toTop) {
  toTop.hidden = false;
  const update = () => toTop.classList.toggle("is-shown", window.scrollY > window.innerHeight * 0.9);
  window.addEventListener("scroll", update, { passive: true });
  update();
  // owner 2026-12-11: on a phone the first tap must already go up. A tap while the page still glides from a swipe only
  // stops that glide (no click follows) and the glide can cancel a smooth scroll – so a touch acts on press, and if the
  // page has not started to move up shortly after, it is sent up once more.
  let lastGo = -1000; // not 0: a click in the first half second after loading was ignored
  const go = () => {
    const now = performance.now();
    if (now - lastGo < 500) return; // the press and the click of the same tap
    lastGo = now;
    const from = window.scrollY;
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    toTop.blur();
    setTimeout(() => {
      if (window.scrollY > 60 && window.scrollY > from * 0.9) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    }, 350);
    // layout still settling while the page scrolls (reveals, the sticky stand) can stop the glide a few px short: finish at the very top
    const settle = () => window.scrollY > 0 && window.scrollY < 60 && window.scrollTo({ top: 0, behavior: "instant" });
    window.addEventListener("scrollend", settle, { once: true });
    setTimeout(settle, 1600);
  };
  toTop.addEventListener("pointerdown", (e) => e.pointerType !== "mouse" && go());
  toTop.addEventListener("click", go);
}
