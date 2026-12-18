// What a visitor cannot do without: the menu and the order form. Loaded before everything else in main.js, so an error in
// a decoration (3D stand, gallery, animations) never takes them away (audit 2026-12-18).

// the texts wait hidden for their animation: after any error they are all shown at once
window.addEventListener("error", () => document.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-visible")));

// ---------- Mobile menu ----------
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

// ---------- Order form ----------
// Order form: check the two required fields, send through Web3Forms (data-key) or open the e-mail app.
const order = document.querySelector("[data-order]");
order?.querySelector('[name="contact"]').removeAttribute("title"); // its text is for the browser's own message
if (order) order.noValidate = true; // our own messages; without this script the browser checks the fields and the form posts itself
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
  // AbortSignal.timeout() is missing in Safari before 16: there every request would have ended in the e-mail app
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    // form data, not JSON: a "simple" request without a CORS preflight (Cloudflare refuses preflights; the MH site does the same)
    const data = new FormData();
    for (const [k, v] of Object.entries(payload)) data.append(k, v);
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { Accept: "application/json" },
      body: data,
      signal: abort.signal,
    });
    ok = res.ok && (await res.json().catch(() => ({}))).success === true;
  } catch {
    ok = false;
  }
  clearTimeout(timer);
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
