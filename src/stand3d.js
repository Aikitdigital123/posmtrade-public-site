// CSS-3D floor display (no WebGL, no library) – the hero of the home page.
// Symmetric stand: back, two sides with front edges, four shelves with printed strips, a base and a topper.
// Products are small 3D boxes standing on the shelves. Every face is shaded from one light.
//
// Behaviour: assembles itself when first visible, turns slowly, can be dragged, and comes apart and back
// together (automatically every few seconds, or with the button). When apart, every shelf level –
// shelf, strip and its products – moves as ONE unit, so nothing passes through anything else.
//
// Geometry (px, centre of the stand = 0,0,0; y grows downwards, z towards the viewer):
const W = 170; // inner width (between the inner faces of the sides)
const T = 4; // board thickness: sides, back and topper are real boards with a visible kraft cut edge
const OUT = W / 2 + T; // half of the outer width – the topper is exactly this wide
const H = 310; // height of sides and back: y from -155 to 155
const D = 96; // depth: z from -48 to 48
const FLANGE = 8; // the front edge of every side is folded inwards by this much
const LIP = W - 2 * FLANGE; // shelf strips and the base sit between the folded front edges
const BASE_H = 30; // base (plinth) at the bottom front: y 125..155
const STRIP_H = 22; // printed strip under the front edge of every shelf
const SHELVES = [-86, -24, 38, 103]; // shelf top surfaces; the lowest strip ends exactly on the base (125)
const PRODUCT = { w: 38, d: 30, z: 2, gap: 50 }; // three boxes per shelf, x = -50, 0, 50
const TOPPER_H = 96;
const COLORS = [
  ["#ff7a59", "#ffc94d", "#3ddc97"],
  ["#7c6cff", "#ff7a59", "#ffc94d"],
  ["#3ddc97", "#ff5fa2", "#ff7a59"],
  ["#ffc94d", "#7c6cff", "#3ddc97"],
];
const productHeight = (level, j) => 34 + ((level + j) % 3) * 8; // 34 / 42 / 50 – always below the next shelf

// Where every group goes when the stand is apart (x, y, z) – an exploded assembly drawing: every part
// moves straight out along its own axis, so the visitor sees how the stand is put together.
const APART = {
  back: [0, 0, -78], // back panel straight backwards
  side: (s) => [s * 72, 0, 0], // sides straight out to the left and right
  topper: [0, -58, -78], // topper with the back, then up out of its slot
  level: (i) => [0, (i - 1.5) * 16, 84], // shelf levels forward, opened up evenly
  base: [0, 42, 84], // base forward with the shelves and down, below the lowest level
  scale: 0.16, // the whole stand shrinks a little when apart, so every part stays in the frame
};

const LIGHT = normalize([-0.45, -0.6, 1]);

function normalize([x, y, z]) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

// One flat face. t = place in the model, n = normal (for light), ex = offset when apart,
// intro = where it flies in from, delay = when (s).
function face(cls, w, h, t, n, ex, intro, delay, html = "", style = "") {
  return { cls, w, h, t, n, ex, intro, delay, html, style };
}

// A product box (front, two sides, top) standing on y = bottom.
function box(parts, cx, bottom, w, h, d, cz, color, ex, delay) {
  const cy = bottom - h / 2;
  const intro = [0, -40, 320];
  const s = `background:${color}`;
  parts.push(face("p-box p-box-front", w, h, `translate3d(${cx}px,${cy}px,${cz + d / 2}px)`, [0, 0, 1], ex, intro, delay, "<i></i><s></s>", s));
  parts.push(face("p-box", d, h, `translate3d(${cx - w / 2}px,${cy}px,${cz}px) rotateY(90deg)`, [1, 0, 0], ex, intro, delay, "", s));
  parts.push(face("p-box", d, h, `translate3d(${cx + w / 2}px,${cy}px,${cz}px) rotateY(90deg)`, [1, 0, 0], ex, intro, delay, "", s));
  parts.push(face("p-box p-box-top", w, d, `translate3d(${cx}px,${bottom - h}px,${cz}px) rotateX(90deg)`, [0, 1, 0], ex, intro, delay, "", s));
}

export const GEOMETRY = { W, T, OUT, H, D, FLANGE, LIP, BASE_H, STRIP_H, SHELVES, TOPPER_H, APART };

export function buildParts() {
  const p = [];
  // back: printed inner face (between the sides) and plain outside that covers the sides' back edges
  p.push(face("p-back p-front-only", W, H, `translate3d(0,0,${-D / 2 + T}px)`, [0, 0, 1], APART.back, [0, 0, -400], 0, "<i></i>"));
  p.push(face("p-rear p-front-only", 2 * OUT, H, `translate3d(0,0,${-D / 2}px) rotateY(180deg)`, [0, 0, 1], APART.back, [0, 0, -400], 0));
  for (const s of [-1, 1]) {
    const ex = APART.side(s);
    const intro = [s * 420, 0, 0];
    // outer printed face, inner face, kraft cut edge on top, folded front edge
    p.push(face("p-side", D, H, `translate3d(${s * OUT}px,0,0) rotateY(90deg)`, [1, 0, 0], ex, intro, 0.25, "<i></i>"));
    p.push(face("p-side-in", D - T, H, `translate3d(${(s * W) / 2}px,0,${T / 2}px) rotateY(90deg)`, [1, 0, 0], ex, intro, 0.25));
    p.push(face("p-cut", T, D, `translate3d(${s * (W / 2 + T / 2)}px,${-H / 2}px,0) rotateX(90deg)`, [0, 1, 0], ex, intro, 0.25));
    p.push(face("p-edge", FLANGE + T, H, `translate3d(${s * (OUT - (FLANGE + T) / 2)}px,0,${D / 2}px)`, [0, 0, 1], ex, intro, 0.25));
  }
  SHELVES.forEach((y, i) => {
    const ex = APART.level(i);
    const delay = 0.55 + i * 0.12;
    p.push(face("p-shelf", W, D - T, `translate3d(0,${y}px,${T / 2}px) rotateX(90deg)`, [0, 1, 0], ex, [0, 0, 520], delay));
    p.push(face("p-strip", LIP, STRIP_H, `translate3d(0,${y + STRIP_H / 2}px,${D / 2}px)`, [0, 0, 1], ex, [0, 0, 520], delay, "<i></i><b></b>"));
    COLORS[i].forEach((color, j) => {
      box(p, (j - 1) * PRODUCT.gap, y, PRODUCT.w, productHeight(i, j), PRODUCT.d, PRODUCT.z, color, ex, 1.25 + i * 0.14 + j * 0.06);
    });
  });
  p.push(face("p-base", LIP, BASE_H, `translate3d(0,${H / 2 - BASE_H / 2}px,${D / 2}px)`, [0, 0, 1], APART.base, [0, 300, 0], 1.0, "<i></i>"));
  // the topper is exactly as wide as the stand and stands ON the sides (bottom edge = top of the sides),
  // in the plane of the back. It is a real board: printed front, plain back and kraft layers in between,
  // so its arched edge shows a thickness when the stand turns.
  const topperY = -H / 2 - TOPPER_H / 2;
  const topper = (z) => `translate3d(0,${topperY}px,${z}px)`;
  const intro = [0, -420, 0];
  for (let k = 1; k < T; k++) p.push(face("p-topper-core", 2 * OUT, TOPPER_H, topper(-D / 2 + k), [0, 0, 1], APART.topper, intro, 2.0));
  p.push(face("p-topper p-front-only", 2 * OUT, TOPPER_H, topper(-D / 2 + T), [0, 0, 1], APART.topper, intro, 2.0, "<i></i><b>POSMTRADE</b><u></u>"));
  p.push(face("p-topper-rear p-front-only", 2 * OUT, TOPPER_H, `${topper(-D / 2)} rotateY(180deg)`, [0, 0, 1], APART.topper, intro, 2.0));
  return p;
}

const easeOutBack = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

export function initStand3d(stage, { reduced }) {
  const stand = stage.querySelector(".stand3d");
  const parts = buildParts();
  stand.innerHTML = parts
    .map(
      (q) =>
        `<div class="${q.cls}" style="width:${q.w}px;height:${q.h}px;margin:${-q.h / 2}px 0 0 ${-q.w / 2}px;${q.style}">${q.html}</div>`,
    )
    .join("");
  const els = [...stand.children];

  let ry = -30;
  let rx = -10;
  let apart = 0;
  let apartTarget = 0;
  let manual = null; // null = automatic cycle, true/false = the visitor's choice
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let idle = 2000;
  let visible = false;
  let started = false;
  let introStart = 0;
  let introDone = reduced;

  function shade(n) {
    const a = (ry * Math.PI) / 180;
    const b = (rx * Math.PI) / 180;
    const x1 = n[0] * Math.cos(a) + n[2] * Math.sin(a);
    const z1 = -n[0] * Math.sin(a) + n[2] * Math.cos(a);
    const y2 = n[1] * Math.cos(b) - z1 * Math.sin(b);
    const z2 = n[1] * Math.sin(b) + z1 * Math.cos(b);
    return (0.42 * (1 - Math.abs(x1 * LIGHT[0] + y2 * LIGHT[1] + z2 * LIGHT[2]))).toFixed(3);
  }

  function render(now) {
    const k = 1 - APART.scale * apart;
    stand.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg) scale3d(${k},${k},${k})`;
    const t = (now - introStart) / 1000;
    let allIn = true;
    parts.forEach((q, i) => {
      let ix = 0;
      let iy = 0;
      let iz = 0;
      let op = 1;
      if (!introDone) {
        const k = Math.min(1, Math.max(0, (t - q.delay) / 0.9));
        if (k < 1) allIn = false;
        const e = 1 - easeOutBack(k);
        [ix, iy, iz] = q.intro.map((v) => v * e);
        op = Math.min(1, k * 3);
      }
      const [x, y, z] = q.ex;
      els[i].style.transform = `translate3d(${x * apart + ix}px,${y * apart + iy}px,${z * apart + iz}px) ${q.t}`;
      els[i].style.opacity = op;
      els[i].style.setProperty("--shade", shade(q.n));
    });
    if (!introDone && allIn) introDone = true;
  }

  // Test hook: state of the stand for the Playwright tests.
  stage.standState = () => ({ apart, introDone, ry, rx, parts: parts.length });

  if (reduced) {
    render(performance.now());
    return { toggle: () => false };
  }

  stage.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    ry += (e.clientX - lastX) * 0.5;
    rx = Math.max(-40, Math.min(-2, rx - (e.clientY - lastY) * 0.3)); // never from below: the stand has no floor
    lastX = e.clientX;
    lastY = e.clientY;
    idle = 0;
  });
  const stop = () => (dragging = false);
  stage.addEventListener("pointerup", stop);
  stage.addEventListener("pointercancel", stop);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !started) {
      started = true;
      introStart = performance.now();
    }
  }).observe(stage);

  let clock = 0;
  let lastCycle = 0;
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(64, now - last);
    last = now;
    if (visible && started) {
      clock += dt;
      idle += dt;
      const facing = Math.cos(((ry + 25) * Math.PI) / 180); // 1 = front towards the visitor, -1 = back
      if (!dragging && idle > 1200) ry += dt * 0.016 * (1 + 2.4 * (1 - facing) / 2);
      if (manual !== null) apartTarget = manual ? 1 : 0;
      else if (introDone) {
        // every ~9 s, once the front faces the visitor, the stand comes apart for 2.6 s
        if (apartTarget === 0 && clock - lastCycle > 9000 && facing > 0.6) {
          apartTarget = 1;
          lastCycle = clock;
        } else if (apartTarget === 1 && clock - lastCycle > 2600) apartTarget = 0;
      }
      apart += (apartTarget - apart) * Math.min(1, dt * 0.004);
      const isApart = apart > 0.5;
      if (isApart !== stage.classList.contains("is-apart")) {
        stage.classList.toggle("is-apart", isApart);
        stage.dispatchEvent(new CustomEvent("standchange", { detail: { apart: isApart } }));
      }
      render(now);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  return {
    toggle() {
      manual = !(manual ?? apart > 0.5);
      return manual;
    },
    // Test hook: put the stand at a fixed angle and state (used by the Playwright detail checks).
    pose(angleY, angleX, apartValue) {
      ry = angleY;
      rx = angleX;
      manual = apartValue > 0.5;
      apart = apartValue;
      introDone = true;
      idle = -1e9;
      render(performance.now());
    },
  };
}
