// CSS-3D floor display (no WebGL, no library) – the hero of the home page.
//
// The stand is assembled out of its shipping box in ~43 s (src/stand/model.js: parts, hinges, timeline),
// filmed by a moving camera (src/stand/camera.js), then shown round once and left turning slowly; every
// ~half minute it is packed back and assembled again. src/stand/qa.js holds the checks the tests run
// (no part through another, nothing under the floor, no jumps).
//
// Every board is a closed slab (six divs), so it shows its thickness when the stand turns; each face gets one
// matrix3d per frame: view (mm → px, y down, camera zoom and focus) · pose of its part · its place on the part.

import { cameraAt, FRONT, PRESENT } from "./stand/camera.js";
import { mul, sc, tr } from "./stand/kit.js";
import { buildModel, DUR, poseAt, STEP_T, stepAt, TL } from "./stand/model.js";

export { cameraAt } from "./stand/camera.js";
export * from "./stand/model.js";

export const S = 0.26; // px per mm at zoom 1
const FACE = sc(1 / S, -1 / S, 1 / S);
const LIGHT = normalize([-0.45, -0.6, 1]);

function normalize([x, y, z]) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

export const viewMatrix = ([, , zoom, fx, fy, fz]) => mul(sc(S * zoom, -S * zoom, S * zoom), tr(-fx, -fy, -fz));

export function initStand3d(stage, { reduced }) {
  const stand = stage.querySelector(".stand3d");
  const steps = [...stage.querySelectorAll(".stand-steps li")];
  const stepsBox = stage.querySelector(".stand-steps");
  const dots = [...stage.querySelectorAll(".stand-dot")];
  const playBtn = stage.querySelector(".stand-play");
  const controls = stage.querySelector(".stand-controls");
  const parts = buildModel();
  const faces = parts.flatMap((p) => p.faces.map((q) => ({ ...q, part: p })));
  stand.innerHTML = faces
    .map(
      (q) =>
        `<div class="${q.cls}" style="width:${(q.w * S).toFixed(2)}px;height:${(q.h * S).toFixed(2)}px;margin:${((-q.h * S) / 2).toFixed(2)}px 0 0 ${((-q.w * S) / 2).toFixed(2)}px;${q.style ?? ""}">${q.html}</div>`,
    )
    .join("");
  const els = [...stand.children];

  let t = reduced ? DUR : 0; // seconds of the assembly: 0 = closed box, DUR = complete with products
  let p = reduced ? PRESENT + 1 : 0; // seconds since it was finished
  let target = DUR;
  let manual = null; // null = automatic cycle, true/false = the visitor's choice (apart / together)
  let speed = 1; // test hook: the tests play it faster
  let cam = null;
  let fixed = null; // test hook: a fixed camera
  let userYaw = 0; // the visitor's own turn (drag), kept on top of the camera
  let userPitch = 0;
  let spin = 0; // slow turn after the presentation
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let visible = false;
  let started = false;
  let introDone = reduced;
  let since = 0; // s packed in the box
  let shown = reduced ? 1 : 0;
  let paused = false; // the visitor's pause
  let introWait = 0.9; // s: the closed box is seen for a moment before it opens
  // Slow device: flat colours (CSS .is-lite) and, if still slow, every second frame only. Decided up front for
  // very weak hardware, otherwise measured over the first seconds of the film.
  let lite = !!((navigator.deviceMemory && navigator.deviceMemory <= 2) || navigator.hardwareConcurrency <= 2);
  let half = false;
  let owed = 0; // s of film time not drawn yet
  const frameTimes = [];
  let frameNo = 0;
  const setLite = (on) => {
    lite = on;
    stage.classList.toggle("is-lite", on);
  };
  if (lite) setLite(true);

  // Framing. The camera's angle follows its keys (src/stand/camera.js); what it looks at and how close is planned
  // once for the whole film on this screen: for every quarter second, the union of everything drawn in the
  // seconds around it, so the camera moves ahead of the action and never hunts. The plan is then smoothed.
  let box = null;
  let plan = null;
  const measure = () => {
    const cs = getComputedStyle(stand);
    box = {
      w: stage.clientWidth,
      h: stage.clientHeight,
      oy: parseFloat(cs.top) || stage.clientHeight * 0.55,
      k: parseFloat(cs.scale) || 1,
      persp: parseFloat(getComputedStyle(stage).perspective) || 1200,
      top: (stepsBox?.offsetTop ?? 0) + 58,
      bottom: (controls?.offsetTop ?? stage.clientHeight - 40) - 10,
    };
  };
  const laidOut = () => box.w > 40 && box.bottom - box.top > 40;

  // world corners (mm) of everything the camera has to keep in the picture at time `at`
  const pointsAt = (at) => {
    const pts = [];
    for (const part of parts) {
      if (part.decal && !(part.strength(at) > 0.01)) continue;
      if ((part.group === "box" || part.name === "shadow-box") && at > TL.slide[0]) continue; // leaving the picture
      if ((part.away && part.away(at)) || (part.offstage && part.offstage(at))) continue; // not yet in it
      const P = poseAt(part, at);
      for (const q of part.faces) {
        const M = mul(P, q.m);
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const x = (u * q.w) / 2;
          const y = (v * q.h) / 2;
          pts.push([M[0] * x + M[4] * y + M[12], M[1] * x + M[5] * y + M[13], M[2] * x + M[6] * y + M[14]]);
        }
      }
    }
    return pts;
  };

  // zoom and screen shift that fit `pts` between the caption and the button, centred, for the angle of `c`
  const solve = (pts, c, maxZoom) => {
    const a = (c[0] * Math.PI) / 180;
    const b = (Math.max(-40, Math.min(-2, c[1])) * Math.PI) / 180;
    const bounds = (zoom, sx = 0, sy = 0) => {
      const V = viewMatrix([0, 0, zoom, c[3], c[4], c[5]]);
      const r = [Infinity, -Infinity, Infinity, -Infinity];
      for (const p of pts) {
        const x0 = V[0] * p[0] + V[12];
        const y0 = V[5] * p[1] + V[13];
        const z0 = V[10] * p[2] + V[14];
        const x1 = x0 * Math.cos(a) + z0 * Math.sin(a);
        const z1 = -x0 * Math.sin(a) + z0 * Math.cos(a);
        const y2 = y0 * Math.cos(b) - z1 * Math.sin(b);
        const z2 = (y0 * Math.sin(b) + z1 * Math.cos(b)) * box.k;
        const persp = box.persp / (box.persp - z2);
        // screen px from the stand's own origin; the shift (sx, sy) is under the perspective too
        const dx = (x1 * box.k + sx) * persp;
        const dy = (box.oy - box.h / 2) * (persp - 1) + (y2 * box.k + sy) * persp;
        r[0] = Math.min(r[0], dx);
        r[1] = Math.max(r[1], dx);
        r[2] = Math.min(r[2], dy);
        r[3] = Math.max(r[3], dy);
      }
      return r;
    };
    const room = [-box.w / 2 + 10, box.w / 2 - 10, box.top - box.oy, box.bottom - box.oy];
    let zoom = c[2];
    let ox = 0;
    let oy = 0;
    let r = bounds(zoom);
    for (let iter = 0; iter < 6; iter++) {
      const k = Math.min((0.95 * (room[1] - room[0])) / (r[1] - r[0]), (0.95 * (room[3] - room[2])) / (r[3] - r[2]));
      if (!(k > 0)) break;
      zoom = Math.min(zoom * k, maxZoom);
      r = bounds(zoom, ox, oy);
      ox += (room[0] + room[1]) / 2 - (r[0] + r[1]) / 2;
      oy += (room[2] + room[3]) / 2 - (r[2] + r[3]) / 2;
      r = bounds(zoom, ox, oy);
    }
    const k = Math.min(1, (0.98 * (room[1] - room[0])) / (r[1] - r[0]), (0.98 * (room[3] - room[2])) / (r[3] - r[2]));
    return [zoom * k, ox / box.k, oy / box.k]; // the CSS scale applies after the transform
  };

  const GRID = 0.25; // s
  const buildPlan = () => {
    const n = Math.ceil(DUR / GRID);
    const samples = Array.from({ length: n + 1 }, (_, i) => pointsAt(Math.min(DUR, i * GRID)));
    const raw = samples.map((_, i) => {
      // everything drawn from 1.5 s before to 1.5 s after
      const pts = [];
      for (let j = Math.max(0, i - 6); j <= Math.min(n, i + 6); j += 2) pts.push(...samples[j]);
      const lo = [0, 1, 2].map((d) => Math.min(...pts.map((q) => q[d])));
      const hi = [0, 1, 2].map((d) => Math.max(...pts.map((q) => q[d])));
      const focus = lo.map((v, d) => (v + hi[d]) / 2);
      const [yaw, pitch] = cameraAt(i * GRID);
      const [zoom, ox, oy] = solve(pts, [yaw, pitch, 1.4, ...focus], 1.4);
      return [focus[0], focus[1], focus[2], zoom, ox, oy];
    });
    // zoom: the closest it may be is the least of its neighbours; then every channel is smoothed (gaussian, 0.6 s)
    const zmin = raw.map((_, i) => Math.min(...raw.slice(Math.max(0, i - 3), i + 4).map((v) => v[3])));
    const smooth = (get) =>
      raw.map((_, i) => {
        let sum = 0;
        let wsum = 0;
        for (let j = i - 7; j <= i + 7; j++) {
          const w = Math.exp(-((j - i) ** 2) / (2 * 2.4 ** 2));
          sum += w * get(Math.max(0, Math.min(n, j)));
          wsum += w;
        }
        return sum / wsum;
      });
    const ch = [0, 1, 2].map((d) => smooth((j) => raw[j][d]));
    const zoom = smooth((j) => zmin[j]).map((z) => z * 0.97);
    const ox = smooth((j) => raw[j][4]);
    const oy = smooth((j) => raw[j][5]);
    plan = raw.map((_, i) => [ch[0][i], ch[1][i], ch[2][i], zoom[i], ox[i], oy[i]]);
  };

  // the camera of the film at time `at`: [yaw, pitch, zoom, focus x, y, z, shift x, y]
  const planned = (at) => {
    if (!box) measure();
    if (!laidOut()) return [...cameraAt(at).slice(0, 2), 1, 0, 780, 0, 0, 0];
    if (!plan) buildPlan();
    const f = Math.max(0, Math.min(plan.length - 1, at / GRID));
    const i = Math.min(plan.length - 2, Math.floor(f));
    const k = f - i;
    const [fx, fy, fz, zoom, ox, oy] = plan[i].map((v, d) => v + (plan[i + 1][d] - v) * k);
    const [yaw, pitch] = cameraAt(at);
    return [yaw, pitch, zoom, fx, fy, fz, ox, oy];
  };

  // a camera at any angle (the visitor's turn, the final turn, the test poses): the same framing, solved live
  const fitted = (c, at) => {
    if (!box) measure();
    if (!laidOut()) return [...c.slice(0, 6), 0, 0];
    const base = planned(Math.min(at, DUR));
    const cc = [c[0], c[1], base[2], base[3], base[4], base[5]];
    const [zoom, ox, oy] = solve(pointsAt(at), cc, base[2] * 1.1);
    return [c[0], c[1], zoom, cc[3], cc[4], cc[5], ox, oy];
  };
  // the camera plan (~50 ms of maths, ~200 ms on a slow phone) is made in an idle moment ahead of time,
  // not in the first frame the stand is seen – on a phone that frame falls in the middle of scrolling
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const warm = () => {
    if (plan) return;
    if (!box) measure();
    if (laidOut()) buildPlan();
  };
  new ResizeObserver(() => {
    box = null;
    plan = null;
    idle(warm, { timeout: 1500 });
  }).observe(stage);
  cam = t < DUR ? planned(t) : fitted(cameraAt(t, p), t);

  const yawOf = () => cam[0] + userYaw;
  const pitchOf = () => Math.max(-40, Math.min(-2, cam[1] + userPitch)); // never from below: there is no floor

  function shade(n, yaw, pitch) {
    const a = (yaw * Math.PI) / 180;
    const b = (pitch * Math.PI) / 180;
    const x1 = n[0] * Math.cos(a) + n[2] * Math.sin(a);
    const z1 = -n[0] * Math.sin(a) + n[2] * Math.cos(a);
    const y2 = n[1] * Math.cos(b) - z1 * Math.sin(b);
    const z2 = n[1] * Math.sin(b) + z1 * Math.cos(b);
    return (0.42 * (1 - Math.abs(x1 * LIGHT[0] + y2 * LIGHT[1] + z2 * LIGHT[2]))).toFixed(3);
  }

  // What was written last into each face (stage 2 of the optimisation, 2026-12-11): a style is written only when its
  // value really changed, so the browser restyles only the faces that move or change their light.
  const written = faces.map(() => ({ tf: "", op: "", vis: null, sh: "" }));
  const lastPose = new Map();
  const matrix = (M) => `matrix3d(${M.map((v) => +v.toFixed(5)).join(",")})`;

  function render() {
    const yaw = yawOf();
    const pitch = pitchOf();
    // the camera (mm → px, zoom and focus) sits on the parent, after its turn: the product parent · face is the same
    // matrix as before (view · pose · place), but a face of a part that does not move keeps its own transform
    const VIEW = viewMatrix(cam);
    stand.style.transform = `translate(${(cam[6] ?? 0).toFixed(2)}px, ${(cam[7] ?? 0).toFixed(2)}px) rotateX(${pitch.toFixed(3)}deg) rotateY(${yaw.toFixed(3)}deg) ${matrix(VIEW)}`;
    stand.style.opacity = shown;
    const moved = new Set();
    for (const part of parts) {
      const pose = poseAt(part, t);
      const prev = lastPose.get(part);
      if (!prev || pose.some((v, k) => v !== prev[k])) moved.add(part);
      lastPose.set(part, pose);
    }
    faces.forEach((q, i) => {
      const el = els[i];
      const L = written[i];
      const pm = moved.has(q.part) || !q.pm;
      if (pm) {
        q.pm = mul(lastPose.get(q.part), q.m);
        const tf = matrix(mul(q.pm, FACE));
        if (tf !== L.tf) el.style.transform = L.tf = tf;
      }
      const PM = q.pm;
      const strength = q.part.decal ? q.part.strength(t) : q.part.fade ? q.part.fade(t) : 1;
      if (q.part.decal || q.part.fade) {
        const op = strength.toFixed(3);
        if (op !== L.op) el.style.opacity = L.op = op;
      }
      const vis = strength > 0.01 && !(q.part.away && q.part.away(t)) ? "" : "hidden";
      if (vis !== L.vis) el.style.visibility = L.vis = vis;
      if (!q.part.decal) {
        const sh = shade([PM[8], -PM[9], PM[10]], yaw, pitch);
        if (sh !== L.sh) el.style.setProperty("--shade", (L.sh = sh));
      }
    });
    const step = stepAt(t);
    steps.forEach((li, i) => li.classList.toggle("is-on", i === step));
    dots.forEach((d, i) => {
      d.classList.toggle("is-on", i === step);
      d.classList.toggle("is-done", i < step);
    });
    stepsBox?.classList.toggle("is-shown", !reduced && started && (t < DUR || p < PRESENT));
  }

  const setTarget = (v) => {
    if (v === target) return;
    target = v;
    since = 0;
    stage.classList.toggle("is-apart", v === 0);
    stage.dispatchEvent(new CustomEvent("standchange", { detail: { apart: v === 0 } }));
  };

  // Test hook: state of the stand for the Playwright tests (apart 1 = packed in the box).
  stage.standState = () => ({
    apart: 1 - t / DUR,
    introDone,
    ry: yawOf(),
    rx: pitchOf(),
    parts: faces.length,
    step: stepAt(t),
    t,
    dur: DUR,
    paused,
    lite,
  });

  // Steps: a click jumps to the start of that step and plays on from there; pause/play.
  const setPaused = (on) => {
    paused = on;
    if (!playBtn) return;
    playBtn.setAttribute("aria-pressed", String(on));
    playBtn.setAttribute("aria-label", on ? playBtn.dataset.play : playBtn.dataset.pause);
  };
  const jump = (i) => {
    manual = manual === null ? null : false;
    setTarget(DUR);
    t = i >= STEP_T.length - 1 ? DUR : STEP_T[i];
    p = 0;
    spin = 0;
    fixed = null;
    started = true;
    shown = 1;
    if (reduced) {
      cam = t < DUR ? planned(t) : fitted(cameraAt(t, p), t);
      render();
    } else {
      introWait = 0;
      setPaused(false);
    }
  };
  dots.forEach((d, i) => d.addEventListener("click", () => jump(i)));
  playBtn?.addEventListener("click", () => setPaused(!paused));
  if (reduced && playBtn) playBtn.hidden = true; // nothing plays by itself

  if (reduced) {
    render();
    return {
      toggle() {
        setTarget(target === DUR ? 0 : DUR);
        t = target;
        cam = t < DUR ? planned(t) : fitted(cameraAt(t, p), t);
        render();
        return target === 0;
      },
      pose(angleY, angleX, apartValue) {
        t = (1 - apartValue) * DUR;
        cam = fitted([angleY, angleX, ...cameraAt(t, p).slice(2)], t);
        render();
      },
      speed() {},
      at(sec) {
        t = sec;
        cam = planned(t);
        render();
      },
    };
  }

  stage.addEventListener("pointerdown", (ev) => {
    if (ev.target.closest("button")) return;
    dragging = true;
    lastX = ev.clientX;
    lastY = ev.clientY;
    stage.setPointerCapture(ev.pointerId);
  });
  stage.addEventListener("pointermove", (ev) => {
    if (!dragging) return;
    userYaw += (ev.clientX - lastX) * 0.5;
    userPitch = Math.max(-30, Math.min(14, userPitch - (ev.clientY - lastY) * 0.3));
    lastX = ev.clientX;
    lastY = ev.clientY;
  });
  const stop = () => (dragging = false);
  stage.addEventListener("pointerup", stop);
  stage.addEventListener("pointercancel", stop);

  let ticking = false; // off screen no frame is scheduled at all; it starts again when the stand comes back
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) started = true;
    if (visible && !ticking) {
      ticking = true;
      last = performance.now();
      requestAnimationFrame(tick);
    }
  }).observe(stage);

  let last = performance.now();
  render();
  const tick = (now) => {
    const raw = now - last;
    owed += (Math.min(64, raw) / 1000) * (paused ? 0 : speed);
    last = now;
    if (visible && started && !document.hidden) {
      // the first ~2 s after the warm-up tell how fast this device draws the stand
      frameNo++;
      if (frameNo > 40 && frameTimes.length < 90 && raw < 200) {
        frameTimes.push(raw);
        if (frameTimes.length === 90) {
          const median = [...frameTimes].sort((a, b) => a - b)[45];
          if (median > 26) setLite(true); // under ~38 fps
          if (median > 40) half = true; // under 25 fps: draw every second frame
        }
      }
    }
    if (visible && started && !(half && frameNo % 2)) {
      const dt = owed; // the time of a skipped frame is not lost (each frame already capped at 64 ms)
      owed = 0;
      shown = Math.min(1, shown + dt / 0.45);
      const facing = Math.cos(((yawOf() - FRONT[0]) * Math.PI) / 180); // 1 = front towards the visitor
      if (manual !== null) setTarget(manual ? 0 : DUR);
      else if (introDone) {
        // after the presentation and a while of turning, with the front to the visitor: packed and assembled again
        if (target === DUR && t === DUR && p > PRESENT + 14 && facing > 0.6) setTarget(0);
        else if (target === 0 && t === 0 && since > 2.5) setTarget(DUR);
      }
      if (introWait > 0) introWait -= dt;
      else {
        // assembled in ~29 s (a third quicker when asked with the button), packed back 3× faster
        const rate = target === DUR ? (manual === false ? 1.5 : 1) : 3;
        t = target > t ? Math.min(target, t + dt * rate) : Math.max(target, t - dt * rate);
        if (t === DUR && !introDone) introDone = true;
      }
      p = t === DUR ? p + dt : 0;
      if (t === 0) since += dt;
      if (p > PRESENT) spin += dt * 9 * (1 + 1.4 * (1 - facing)); // slower with the front to the visitor

      let want;
      if (fixed) want = fixed;
      else if (t < DUR && !userYaw && !userPitch) want = planned(t); // the film's own planned camera
      else {
        const c = t < DUR ? planned(t) : p <= PRESENT ? cameraAt(DUR, p) : [FRONT[0] + spin, ...FRONT.slice(1)];
        want = fitted([c[0] + userYaw, c[1] + userPitch, ...c.slice(2)], t); // turned by the visitor: framed live
        want[0] -= userYaw;
        want[1] -= userPitch;
      }
      // the camera follows its path with a short lag: changes of mode never jump
      const k = 1 - Math.exp(-dt / 0.22);
      const wrap = 360 * Math.round((cam[0] - want[0]) / 360);
      cam = cam.map((v, i) => v + (want[i] + (i === 0 ? wrap : 0) - v) * k);
      render();
    }
    if (!visible) {
      owed = 0;
      ticking = false;
      return;
    }
    requestAnimationFrame(tick);
  };

  return {
    toggle() {
      manual = target === DUR; // true = take apart
      setTarget(manual ? 0 : DUR);
      return manual;
    },
    // Test hook: put the stand at a fixed angle and state (used by the Playwright detail checks).
    pose(angleY, angleX, apartValue) {
      box = null;
      manual = apartValue > 0.5;
      setTarget(manual ? 0 : DUR);
      t = (1 - apartValue) * DUR;
      p = 0;
      userYaw = 0;
      userPitch = 0;
      fixed = fitted([angleY, angleX, ...cameraAt(t).slice(2)], t);
      cam = fixed;
      introDone = true;
      introWait = 0;
      shown = 1;
      render();
    },
    // Test hook: play faster.
    speed(k) {
      speed = k;
    },
    // Test hook: the light version for slow devices.
    lite(on) {
      setLite(on);
    },
    // Test hook: freeze the film at second `sec` with its own camera (`present` = seconds of the final turn).
    at(sec, present = 0) {
      box = null;
      t = sec;
      p = present;
      userYaw = 0;
      userPitch = 0;
      fixed = p > 0 ? fitted(cameraAt(t, p), t) : planned(t);
      cam = fixed;
      started = true;
      introWait = 0;
      shown = 1;
      render();
    },
  };
}
