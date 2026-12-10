// CSS-3D floor display (no WebGL, no library) – the hero of the home page.
//
// The stand is folded from ONE flat cardboard blank, exactly like a real display is put together
// (order of the paper assembly instruction, designer's model 2026-12-10):
//   1. part A lies flat: back panel in the middle, the two sides to the left and right, shelves hanging
//      down in front of the back, every shelf with its front lip, the lowest one with the base;
//   2. the shelves rise to horizontal, their front lips fold up;
//   3. the sides fold forward by 90° and the stand comes down onto the floor;
//   4. the base folds down under the lowest shelf;
//   5. the header (part B) is slid in on top;
//   6. products are put on the shelves.
// Taking it apart runs the same steps backwards. Colours and print are the site's own.
//
// Model units are millimetres of the real stand, y up, the floor is y = 0, z towards the viewer.
// Every board is a closed slab (six faces), so it shows its thickness when the stand turns.
// Each face gets one matrix3d per frame: view (mm → px, y down) · pose of its part (hinges) · its place.

export const D = {
  W: 442,
  ts: 24,
  Hs: 1300,
  Dp: 384.5,
  Hb: 1300,
  tb: 8,
  L: [310, 720, 1120],
  sd: 345,
  sT: 8,
  lip: 55,
  lt: 6,
};
export const HEADER = { h: 370, bottom: 1190, t: 6 };
export const S = 0.26; // px per mm: the assembled stand (with header) is ~405 px high, as before
const CY = 780; // mm: height of the point the stand turns around (middle of 0…1560)
const LIFT = 420; // mm: the flat blank is held this high, so the hanging shelves never touch the floor
const FOLD_END = 0.84; // T 0…0.84 = folding (steps 1–5), 0.86…1 = products go on the shelves
const ZP = -D.Dp / 2 + D.tb; // front face of the back panel = plane of the hinges
const RAD = Math.PI / 180;

// Step boundaries on the folding scale 0…1 (from the instruction) and their place on T.
const STEP_ENDS = [0.05, 0.25, 0.4, 0.55, 1].map((f) => f * FOLD_END).concat(1);

export const PRODUCT = { w: 118, d: 190, gap: 150, z: ZP + D.sd / 2 - 15 };
const PRODUCT_H = [
  [250, 300, 270],
  [290, 240, 280],
  [150, 165, 140],
];
const COLORS = [
  ["#ff7a59", "#ffc94d", "#3ddc97"],
  ["#7c6cff", "#ff7a59", "#ffc94d"],
  ["#3ddc97", "#ff5fa2", "#7c6cff"],
];

// ---------- small matrix kit (4×4, column-major like CSS matrix3d) ----------
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
  return o;
}
const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const sc = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const rx = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
};
const ry = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
};
export const apply = (m, [x, y, z], w = 1) => [
  m[0] * x + m[4] * y + m[8] * z + m[12] * w,
  m[1] * x + m[5] * y + m[9] * z + m[13] * w,
  m[2] * x + m[6] * y + m[10] * z + m[14] * w,
];
// A list of moves applied one after the other: {rx|ry: angle} turns about the origin, {t: [x,y,z]} moves.
function ops(list) {
  let m = ID;
  for (const o of list) {
    if (o.rx) m = mul(rx(o.rx), m);
    if (o.ry) m = mul(ry(o.ry), m);
    if (o.t) m = mul(tr(...o.t), m);
  }
  return m;
}

// ---------- timing ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

// ---------- the blank ----------
// One face of a slab: size w×h (mm), where it sits on the slab (matrix), its print.
// Faces: f front (+z), b back (-z), r/l right/left (±x), t/u top/bottom (±y).
// `flipBack` turns the back face about x instead of y, so its print is upright once the part is folded over.
function slab(w, h, d, [cx, cy, cz], cls, html = {}, flipBack = false) {
  const faces = [
    ["f", w, h, tr(cx, cy, cz + d / 2)],
    [
      "b",
      w,
      h,
      mul(tr(cx, cy, cz - d / 2), flipBack ? rx(Math.PI) : ry(Math.PI)),
    ],
    ["r", d, h, mul(tr(cx + w / 2, cy, cz), ry(Math.PI / 2))],
    ["l", d, h, mul(tr(cx - w / 2, cy, cz), ry(-Math.PI / 2))],
    ["t", w, d, mul(tr(cx, cy + h / 2, cz), rx(-Math.PI / 2))],
    ["u", w, d, mul(tr(cx, cy - h / 2, cz), rx(Math.PI / 2))],
  ];
  return faces.map(([k, fw, fh, m]) => ({
    cls: cls[k] ?? cls.edge ?? "p-cut",
    w: fw,
    h: fh,
    m,
    html: html[k] ?? "",
  }));
}

// The fold of every part as a function of f (folding progress 0…1) – the designer's timing, 1:1.
const lift = (f) => LIFT * (1 - ease(seg(f, 0.3, 0.38)));
const onFloor = (f, list) => [...list, { t: [0, lift(f), 0] }];
const shelfStart = (i) => 0.05 + i * 0.05;
const shelfPose = (i) => (f) =>
  onFloor(f, [
    { rx: -ease(seg(f, shelfStart(i), shelfStart(i) + 0.16)) * 90 * RAD },
    { t: [0, D.L[i] - D.sT, ZP] },
  ]);

export function buildModel() {
  const parts = [];
  const add = (name, faces, pose, extra = {}) =>
    parts.push({ name, faces, pose, ...extra });

  // back panel (A): printed inside towards the visitor, plain outside
  add(
    "back",
    slab(
      D.W,
      D.Hb,
      D.tb,
      [0, D.Hb / 2, 0],
      { f: "p-back", b: "p-rear" },
      { f: "<i></i>" },
    ),
    (f) => onFloor(f, [{ t: [0, 0, -D.Dp / 2 + D.tb / 2] }]),
  );

  // sides: hinged at the back panel's edges, flat to the left/right, fold forward by 90°.
  // Outside print on the face that ends up outside; the free end becomes the front edge.
  for (const s of [1, -1]) {
    const outer = s > 0 ? "b" : "f";
    const inner = s > 0 ? "f" : "b";
    const faces = slab(
      D.Dp,
      D.Hs,
      D.ts,
      [D.Dp / 2, D.Hs / 2, s > 0 ? -D.ts / 2 : D.ts / 2],
      {
        [outer]: "p-side",
        [inner]: "p-side-in",
        r: "p-edge",
        edge: "p-cut",
      },
      { [outer]: "<i></i>" },
    );
    add(s > 0 ? "side-right" : "side-left", faces, (f) => {
      const u = ease(seg(f, 0.25, 0.4));
      return onFloor(f, [
        { ry: s > 0 ? -u * 90 * RAD : (180 + u * 90) * RAD },
        { t: [(s * D.W) / 2, 0, ZP] },
      ]);
    });
  }

  // shelves: hang down in front of the back, rise to horizontal; the lip on the free edge folds up
  D.L.forEach((_, i) => {
    const pose = shelfPose(i);
    const a = shelfStart(i);
    add(
      `shelf-${i}`,
      slab(D.W, D.sd, D.sT, [0, -D.sd / 2, D.sT / 2], {
        f: "p-shelf",
        b: "p-under",
      }),
      pose,
    );
    add(
      `lip-${i}`,
      slab(
        D.W,
        D.lip,
        D.lt,
        [0, -D.lip / 2, D.lt / 2],
        { b: "p-strip", f: "p-lip-in" },
        { b: "<i></i><b></b>" },
        true,
      ),
      (f) => [
        { rx: -ease(seg(f, a + 0.12, a + 0.22)) * 90 * RAD },
        { t: [0, -D.sd, 0] },
        ...pose(f),
      ],
    );
  });

  // base: hangs on beyond the lowest shelf's front edge, folds down to the floor
  const baseH = D.L[0] - D.sT;
  add(
    "base",
    slab(
      D.W,
      baseH,
      6,
      [0, baseH / 2, -3],
      { b: "p-base", f: "p-under" },
      { b: "<i></i><b></b>" },
      true,
    ),
    (f) => [
      { rx: -ease(seg(f, 0.4, 0.55)) * 90 * RAD },
      { t: [0, -D.sd - 5, 0] },
      ...shelfPose(0)(f),
    ],
  );

  // header (B): comes in from the left in an arc and slides into its slot in front of the back panel.
  // An arched board – printed front, plain back, kraft core – so no straight edge faces here.
  const hy = HEADER.bottom + HEADER.h / 2;
  const header = [
    {
      cls: "p-topper",
      w: D.W,
      h: HEADER.h,
      m: tr(0, 0, HEADER.t / 2),
      html: "<i></i><b>POSMTRADE</b><u></u>",
    },
    { cls: "p-topper-core", w: D.W, h: HEADER.h, m: tr(0, 0, 0), html: "" },
    {
      cls: "p-topper-rear",
      w: D.W,
      h: HEADER.h,
      m: mul(tr(0, 0, -HEADER.t / 2), ry(Math.PI)),
      html: "",
    },
  ];
  add("header", header, (f) => {
    const u = ease(seg(f, 0.6, 0.9));
    const from = [-640, 700, ZP + 260];
    const to = [0, hy, ZP + 3.5];
    const p = from.map((v, k) => v + (to[k] - v) * u);
    p[1] += 300 * Math.sin(Math.PI * u);
    return [{ ry: (1 - u) * 35 * RAD }, { t: p }];
  });

  // products: three boxes per shelf, put on after the stand is complete (bottom shelf first)
  D.L.forEach((L, i) => {
    PRODUCT_H[i].forEach((h, j) => {
      const k = i * 3 + j;
      const x = (j - 1) * PRODUCT.gap;
      const faces = slab(
        PRODUCT.w,
        h,
        PRODUCT.d,
        [x, L + h / 2, PRODUCT.z],
        { f: "p-box p-box-front", t: "p-box p-box-top", edge: "p-box" },
        { f: "<i></i><s></s>" },
      ).map((q) => ({ ...q, style: `background:${COLORS[i][j]}` }));
      add(
        `product-${i}-${j}`,
        faces,
        (_, T) => [{ t: [0, 260 * (1 - ease(productIn(T, k))), 0] }],
        {
          opacity: (T) => clamp(productIn(T, k) * 3),
        },
      );
    });
  });
  return parts;
}

const productIn = (T, k) =>
  seg(seg(T, FOLD_END + 0.02, 1), k * 0.06, k * 0.06 + 0.46);

// Pose matrix of a part at T (0 = flat blank, 1 = complete with products).
export function poseAt(part, T) {
  const f = clamp(T / FOLD_END);
  return ops(part.pose(f, T));
}

// World corners (mm) of every face at T – used by the model tests.
export function facesAt(T, parts = buildModel()) {
  const out = [];
  for (const part of parts) {
    const P = poseAt(part, T);
    for (const q of part.faces) {
      const M = mul(P, q.m);
      const corners = [
        [-q.w / 2, -q.h / 2, 0],
        [q.w / 2, -q.h / 2, 0],
        [q.w / 2, q.h / 2, 0],
        [-q.w / 2, q.h / 2, 0],
      ].map((c) => apply(M, c));
      out.push({
        part: part.name,
        cls: q.cls,
        corners,
        opacity: part.opacity ? part.opacity(T) : 1,
      });
    }
  }
  return out;
}

export const stepAt = (T) => STEP_ENDS.findIndex((e) => T <= e + 1e-9);

// view: world mm (y up) → CSS px (y down) around the turning point; face: CSS px of the div → mm on the face
const VIEW = mul(sc(S, -S, S), tr(0, -CY, 0));
const FACE = sc(1 / S, -1 / S, 1 / S);
const LIGHT = normalize([-0.45, -0.6, 1]);

function normalize([x, y, z]) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

export function initStand3d(stage, { reduced }) {
  const stand = stage.querySelector(".stand3d");
  const steps = [...stage.querySelectorAll(".stand-steps li")];
  const stepsBox = stage.querySelector(".stand-steps");
  const parts = buildModel();
  const faces = parts.flatMap((p) => p.faces.map((q) => ({ ...q, part: p })));
  stand.innerHTML = faces
    .map(
      (q) =>
        `<div class="${q.cls}" style="width:${(q.w * S).toFixed(2)}px;height:${(q.h * S).toFixed(2)}px;margin:${((-q.h * S) / 2).toFixed(2)}px 0 0 ${((-q.w * S) / 2).toFixed(2)}px;${q.style ?? ""}">${q.html}</div>`,
    )
    .join("");
  const els = [...stand.children];

  let yaw = -32;
  let pitch = -12;
  let T = reduced ? 1 : 0; // 0 = flat blank, 1 = complete stand with products
  let target = 1;
  let manual = null; // null = automatic cycle, true/false = the visitor's choice (apart / together)
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let idle = 0;
  let visible = false;
  let started = false;
  let introDone = reduced;
  let since = 0; // ms in the current resting state (complete or flat)
  let shown = reduced ? 1 : 0;

  function shade(n) {
    const a = (yaw * Math.PI) / 180;
    const b = (pitch * Math.PI) / 180;
    const x1 = n[0] * Math.cos(a) + n[2] * Math.sin(a);
    const z1 = -n[0] * Math.sin(a) + n[2] * Math.cos(a);
    const y2 = n[1] * Math.cos(b) - z1 * Math.sin(b);
    const z2 = n[1] * Math.sin(b) + z1 * Math.cos(b);
    return (
      0.42 *
      (1 - Math.abs(x1 * LIGHT[0] + y2 * LIGHT[1] + z2 * LIGHT[2]))
    ).toFixed(3);
  }

  function render() {
    const f = clamp(T / FOLD_END);
    const k = 1 - 0.12 * (1 - ease(seg(f, 0.25, 0.4))); // the wide flat blank is shown a little smaller
    stand.style.transform = `rotateX(${pitch}deg) rotateY(${yaw}deg) scale3d(${k},${k},${k})`;
    stand.style.opacity = shown;
    stage.style.setProperty("--lift", (lift(f) / LIFT).toFixed(3));
    const poses = new Map(parts.map((p) => [p, poseAt(p, T)]));
    faces.forEach((q, i) => {
      const PM = mul(poses.get(q.part), q.m);
      const M = mul(VIEW, mul(PM, FACE));
      const el = els[i];
      el.style.transform = `matrix3d(${M.map((v) => +v.toFixed(5)).join(",")})`;
      const op = q.part.opacity ? q.part.opacity(T) : 1;
      el.style.opacity = op;
      el.style.visibility = op > 0 ? "" : "hidden";
      el.style.setProperty("--shade", shade([PM[8], -PM[9], PM[10]]));
    });
    const step = stepAt(T);
    steps.forEach((li, i) => li.classList.toggle("is-on", i === step));
    stepsBox?.classList.toggle("is-shown", !reduced && started && T < 0.999);
  }

  const setTarget = (v) => {
    if (v === target) return;
    target = v;
    since = 0;
    stage.classList.toggle("is-apart", v === 0);
    stage.dispatchEvent(
      new CustomEvent("standchange", { detail: { apart: v === 0 } }),
    );
  };

  // Test hook: state of the stand for the Playwright tests (apart 1 = flat blank).
  stage.standState = () => ({
    apart: 1 - T,
    introDone,
    ry: yaw,
    rx: pitch,
    parts: faces.length,
    step: stepAt(T),
  });

  if (reduced) {
    render();
    return {
      toggle() {
        setTarget(target === 1 ? 0 : 1);
        T = target;
        render();
        return target === 0;
      },
      pose(angleY, angleX, apartValue) {
        yaw = angleY;
        pitch = angleX;
        T = 1 - apartValue;
        render();
      },
    };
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
    yaw += (e.clientX - lastX) * 0.5;
    pitch = Math.max(-40, Math.min(-2, pitch - (e.clientY - lastY) * 0.3)); // never from below: there is no floor
    lastX = e.clientX;
    lastY = e.clientY;
    idle = 0;
  });
  const stop = () => (dragging = false);
  stage.addEventListener("pointerup", stop);
  stage.addEventListener("pointercancel", stop);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) started = true;
  }).observe(stage);

  let introWait = 900; // the flat blank is seen for a moment before it starts folding
  let last = performance.now();
  render();
  const tick = (now) => {
    const dt = Math.min(64, now - last);
    last = now;
    if (visible && started) {
      idle += dt;
      since += dt;
      shown = Math.min(1, shown + dt / 450);
      if (manual !== null) setTarget(manual ? 0 : 1);
      else if (introDone) {
        const facing = Math.cos(((yaw + 25) * Math.PI) / 180); // 1 = front towards the visitor
        // every ~10 s, with the front towards the visitor, the stand is taken apart and folded again
        if (target === 1 && T === 1 && since > 10000 && facing > 0.6)
          setTarget(0);
        else if (target === 0 && T === 0 && since > 1600) setTarget(1);
      }
      if (introWait > 0) introWait -= dt;
      else {
        // folding takes ~6.5 s (a bit quicker when asked with the button), taking apart ~3.2 s
        const rate =
          target === 1 ? (manual === false ? 1 / 4500 : 1 / 6500) : 1 / 3200;
        T =
          target > T
            ? Math.min(target, T + dt * rate)
            : Math.max(target, T - dt * rate);
        if (T === 1 && !introDone) {
          introDone = true;
          since = 0;
        }
      }
      if (!dragging && idle > 1200) {
        if (T < 1 || target === 0) {
          // while folding, turn to the three-quarter view in which every step reads best
          const goal = -32 + 360 * Math.round((yaw + 32) / 360);
          yaw += (goal - yaw) * Math.min(1, dt * 0.003);
          pitch += (-14 - pitch) * Math.min(1, dt * 0.003);
        } else {
          const facing = Math.cos(((yaw + 25) * Math.PI) / 180);
          yaw += dt * 0.016 * (1 + (2.4 * (1 - facing)) / 2);
        }
      }
      render();
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  return {
    toggle() {
      manual = target === 1; // true = take apart
      setTarget(manual ? 0 : 1);
      return manual;
    },
    // Test hook: put the stand at a fixed angle and state (used by the Playwright detail checks).
    pose(angleY, angleX, apartValue) {
      yaw = angleY;
      pitch = angleX;
      manual = apartValue > 0.5;
      setTarget(manual ? 0 : 1);
      T = 1 - apartValue;
      introDone = true;
      introWait = 0;
      shown = 1;
      idle = -1e9;
      render();
    },
  };
}
