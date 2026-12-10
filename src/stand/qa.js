// Checks of the assembly (used by the tests, never loaded by the page): solids that go through each other,
// parts under the floor, parts that jump between frames.

import { buildModel, DUR, solidsAt } from "./model.js";

// Pairs joined by a crease or hinge: they touch along a line by construction.
const HINGED = [
  ["back", "side-left"],
  ["back", "side-right"],
  ["back", "shelf-0"],
  ["back", "shelf-1"],
  ["back", "shelf-2"],
  ["shelf-0", "lip-0"],
  ["shelf-1", "lip-1"],
  ["shelf-2", "lip-2"],
  ["shelf-0", "base"],
  ["lip-0", "base"],
];
const hinged = new Set(HINGED.flatMap(([a, b]) => [`${a}|${b}`, `${b}|${a}`]));
export const isHinged = (a, b) => hinged.has(`${a.name}|${b.name}`) || (a.group === "box" && b.group === "box");

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Depth (mm) by which two oriented boxes overlap; ≤ 0 = apart or only touching (separating axis test).
export function overlap(A, B) {
  const d = A.center.map((v, i) => B.center[i] - v);
  let depth = Infinity;
  const axes = [...A.axes, ...B.axes];
  for (const a of A.axes) for (const b of B.axes) axes.push(cross(a, b));
  for (const ax of axes) {
    const l = Math.hypot(...ax);
    if (l < 1e-6) continue;
    const n = ax.map((v) => v / l);
    const ra = A.axes.reduce((s, u, k) => s + A.half[k] * Math.abs(dot(u, n)), 0);
    const rb = B.axes.reduce((s, u, k) => s + B.half[k] * Math.abs(dot(u, n)), 0);
    depth = Math.min(depth, ra + rb - Math.abs(dot(d, n)));
    if (depth <= 0) return depth;
  }
  return depth;
}

const corners = (s) => {
  const out = [];
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      for (const k of [-1, 1])
        out.push(s.center.map((c, n) => c + i * s.half[0] * s.axes[0][n] + j * s.half[1] * s.axes[1][n] + k * s.half[2] * s.axes[2][n]));
  return out;
};

// Every problem over `frames` evenly spaced moments of the whole assembly.
export function audit({ frames = 1200, tolerance = 1 } = {}) {
  const parts = buildModel();
  const problems = [];
  let prev = null;
  for (let n = 0; n <= frames; n++) {
    const t = (DUR * n) / frames;
    const solids = solidsAt(t, parts);
    for (let i = 0; i < solids.length; i++) {
      const a = solids[i];
      if (!a.shown) continue;
      const low = Math.min(...corners(a).map((p) => p[1]));
      if (low < -0.5) problems.push({ t, kind: "under-floor", part: a.name, by: -low });
      for (let j = i + 1; j < solids.length; j++) {
        const b = solids[j];
        if (!b.shown || isHinged(a, b) || a.group === b.group) continue;
        const o = overlap(a, b);
        if (o > tolerance) problems.push({ t, kind: "collision", part: `${a.name} × ${b.name}`, by: o });
      }
      // continuity: at 60 fps of the slowest playback no corner moves more than 40 mm between two frames
      if (prev) {
        const step = (DUR / frames) * 60; // frames of 1/60 s in one sample
        const move = Math.max(...corners(a).map((p, k) => Math.hypot(...p.map((v, m) => v - prev[i][k][m]))));
        if (move / step > 40) problems.push({ t, kind: "jump", part: a.name, by: move / step });
      }
    }
    prev = solids.map(corners);
  }
  return problems;
}
