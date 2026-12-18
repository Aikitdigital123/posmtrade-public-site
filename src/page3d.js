// «3D до друку»: turning in 3D, the phone camera (Quick Look on iPhone, Scene Viewer on Android), the link.
import "./styles/page3d.css";

const root = document.querySelector("[data-stand-page]");
const d = JSON.parse(root.dataset.standPage);
const $ = (s) => document.querySelector(s);
const view = $("[data-view]");
const picture = view.querySelector("img");
const state = view.querySelector(".sp-state");
const hint = $("[data-hint]");
const go = $("[data-go]");
const file = (ext) => `${import.meta.env.BASE_URL}3d/${d.key}.${ext}`;

// "other" = an iPhone or iPad browser that cannot open AR (an app's built-in browser)
function phoneKind() {
  const touch = navigator.maxTouchPoints > 0 || /iPhone|iPad/.test(navigator.userAgent);
  try {
    if (touch && document.createElement("a").relList.supports("ar")) return "iphone";
  } catch {
    // an old browser without this check
  }
  if (/Android/i.test(navigator.userAgent)) return "android";
  return touch && /iPhone|iPad|Macintosh/.test(navigator.userAgent) ? "other" : "computer";
}
const phone = phoneKind();
const camera = phone === "iphone" || phone === "android";

let viewer = null; // { stop } of the running 3D
let turn = 0; // the latest request wins when somebody taps quickly

function cameraLink() {
  if (phone === "iphone") {
    // the banner button stays on the screen and leaves the camera; the tip is the only text we can show inside it.
    // Quick Look banners take text only: a calm 👆 instead of the yellow warning sign (owner 2026-12-18)
    const banner = { callToAction: d.bannerClose, checkoutTitle: `👆 ${d.hintTitle}`, checkoutSubtitle: d.bannerSub };
    return `${file("usdz")}#${Object.entries(banner).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")}`;
  }
  const query = new URLSearchParams({ file: new URL(file("glb"), location.href).href, mode: "ar_preferred", title: d.name });
  return `intent://arvr.google.com/scene-viewer/1.2?${query}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(`${location.href.split("#")[0]}#no-ar`)};end;`;
}

const say = (text) => {
  state.textContent = text;
  state.hidden = !text;
};

function still() {
  turn++;
  viewer?.stop();
  viewer = null;
  picture.src = file("jpg");
  picture.hidden = false;
  say("");
  $("[data-turn]").hidden = false;
}

async function spin() {
  const mine = ++turn;
  viewer?.stop();
  viewer = null;
  picture.src = file("jpg");
  picture.hidden = false;
  $("[data-turn]").hidden = true;
  say(d.loading);
  // on a phone the 3D window sits above the button: bring it into sight, or the tap looks like it did nothing (owner 2026-12-18)
  if (phone !== "computer") {
    const r = view.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight) {
      view.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }
  let next = null;
  try {
    const { startViewer } = await import("./viewer3d.js");
    if (mine !== turn) return;
    next = await startViewer(view, file("glb"), still);
  } catch {
    if (mine === turn) {
      say(d.failed);
      $("[data-turn]").hidden = false; // try again
    }
    return;
  }
  if (mine !== turn) return next.stop();
  viewer = next;
  picture.hidden = true;
  if (phone === "computer") return say("");
  say(d.drag); // the tip goes away with the first touch
  view.addEventListener("pointerdown", () => mine === turn && say(""), { once: true });
}

$("[data-turn]").addEventListener("click", spin);

if (camera) {
  $("[data-place]").hidden = false;
  $("[data-steps-ar]").hidden = false;
  document.querySelectorAll("[data-exit]").forEach((li) => (li.hidden = li.dataset.exit !== phone));
  $("[data-place]").addEventListener("click", () => {
    still(); // 3D on the page and the camera together made an iPhone stutter
    go.href = cameraLink();
    if (phone === "iphone") {
      go.rel = "ar"; // Safari opens AR only when the picture is the link's single child element
      go.querySelector("img").src = file("jpg");
    } else go.querySelector("img")?.remove();
    if (hint.showModal) hint.showModal();
    else go.click(); // Safari before 15.4 has no dialog: straight to the camera
  });
  // Android without the Google viewer comes back here instead of doing nothing
  const showNoAr = () => {
    if (hint.open) hint.close();
    $("[data-no-ar]").hidden = false;
  };
  const noAr = () => {
    if (location.hash !== "#no-ar") return;
    history.replaceState(null, "", location.pathname + location.search);
    showNoAr();
    spin();
  };
  window.addEventListener("hashchange", noAr);
  noAr();
  // a browser inside an app (Facebook, Telegram…) may ignore the link without a word. A slow phone looks the same for a while,
  // so the note only asks «did it not open?», starts nothing, and goes away when the camera opens after all
  let waiting = 0;
  const left = () => {
    clearTimeout(waiting);
    $("[data-no-ar]").hidden = true;
    document.removeEventListener("visibilitychange", left);
    window.removeEventListener("blur", left);
  };
  const watchCamera = () => {
    left();
    document.addEventListener("visibilitychange", left);
    window.addEventListener("blur", left);
    waiting = setTimeout(showNoAr, 5000);
  };
  // the link must stay in the page while the phone opens the camera from it
  go.addEventListener("click", () => {
    setTimeout(() => hint.open && hint.close(), 1500);
    if (phone === "android") watchCamera();
  });
  $("[data-hint-close]").addEventListener("click", () => hint.close());
  hint.addEventListener("click", (e) => e.target === hint && hint.close());
}
$("[data-other]").hidden = phone !== "other";
$("[data-qr]").hidden = phone !== "computer";
if (phone === "computer") spin();
else if (!turn) $("[data-turn]").hidden = false;

const share = $("[data-share]");
const label = share.textContent;
share.addEventListener("click", async () => {
  if (phone !== "computer" && navigator.share) {
    try {
      await navigator.share({ title: document.title, text: d.shareText, url: d.url });
      return;
    } catch (e) {
      if (e.name === "AbortError") return; // closed by the person
    }
  }
  try {
    await navigator.clipboard.writeText(`${d.shareText}\n${d.url}`);
    share.textContent = d.copied;
    setTimeout(() => (share.textContent = label), 2000);
  } catch {
    window.prompt(label, d.url);
  }
});
