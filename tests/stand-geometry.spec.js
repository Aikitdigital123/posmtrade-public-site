// The 3D stand model itself (no browser needed). It comes out of one shipping box with its sides folded behind
// the back and is assembled in the designer's order. The checks: no part ever goes through another (only boards
// joined by a crease touch), nothing under the floor, no jumps, the hinges stay on their parents, the steps never
// overlap, nothing fades, everything ends where the drawing has it, the camera never comes inside the scene,
// and no two boards share a plane facing the same way (that flickers).
import { expect, test } from "@playwright/test";
import { cameraAt, PRESENT } from "../src/stand/camera.js";
import { apply, invRigid, mul } from "../src/stand/kit.js";
import { BOX, BOX_FADE, boxDx, buildModel, D, DUR, facesAt, HEADER, poseAt, PRODUCT, STEP_T, stepAt, TL, ZP } from "../src/stand/model.js";
import { audit } from "../src/stand/qa.js";
import { S, viewMatrix } from "../src/stand3d.js";

const parts = buildModel();
const at = (t) => facesAt(t, parts);
const bounds = (faces) => {
  const pts = faces.flatMap((f) => f.corners);
  const k = (i, fn) => fn(...pts.map((p) => p[i]));
  return {
    x: [k(0, Math.min), k(0, Math.max)],
    y: [k(1, Math.min), k(1, Math.max)],
    z: [k(2, Math.min), k(2, Math.max)],
  };
};
const of = (faces, name) => faces.filter((f) => f.part === name || f.part.startsWith(`${name}-`));
const isA = (f) => ["back", "side", "shelf", "lip", "base"].some((n) => f.part === n || f.part.startsWith(`${n}-`));
const part = (name) => parts.find((p) => p.name === name);

test.describe("stand model", () => {
  test.skip(({ isMobile }) => isMobile, "model checks run once");

  test("has every part: box, back, 2 sides, 3 shelves with lips, base, header, 9 products, 2 floor shadows", () => {
    const names = parts.map((p) => p.name);
    const count = (pre) => names.filter((n) => n === pre || n.startsWith(`${pre}-`)).length;
    expect([count("box"), count("back"), count("side"), count("shelf"), count("lip")]).toEqual([7, 1, 2, 3, 3]);
    expect([count("base"), count("header"), count("product"), count("shadow")]).toEqual([1, 1, 9, 2]);
    const faces = at(DUR);
    for (const cls of ["p-back", "p-rear", "p-side", "p-side-in", "p-edge", "p-shelf", "p-strip", "p-base", "p-topper"])
      expect(
        faces.some((f) => f.cls === cls),
        cls,
      ).toBe(true);
  });

  test("start: the closed box holds A (flat, sides folded behind) and the header; the goods are not there yet", () => {
    const start = at(0);
    const box = bounds(of(start, "box"));
    expect(box.x).toEqual([expect.closeTo(-BOX.w / 2, 3), expect.closeTo(BOX.w / 2, 3)]);
    expect(box.y).toEqual([expect.closeTo(0, 3), expect.closeTo(BOX.h + BOX.t, 3)]); // lids closed
    const inside = bounds(start.filter((f) => isA(f) || f.part === "header"));
    expect(inside.x[0]).toBeGreaterThan(-BOX.w / 2 + BOX.t);
    expect(inside.x[1]).toBeLessThan(BOX.w / 2 - BOX.t);
    expect(inside.y[0]).toBeGreaterThan(BOX.t);
    expect(inside.y[1]).toBeLessThan(BOX.h);
    expect(inside.z[0]).toBeGreaterThan(BOX.z - BOX.l / 2 + BOX.t);
    expect(inside.z[1]).toBeLessThan(BOX.z + BOX.l / 2 - BOX.t);
    const a = bounds(start.filter(isA));
    expect(a.z[1] - a.z[0]).toBeGreaterThan(D.Hb); // lies flat
    expect(a.x[1] - a.x[0]).toBeLessThan(D.W + 2 * D.ts + 1); // sides folded in
    expect(of(start, "product").every((f) => !f.shown)).toBe(true); // they come in at the end
  });

  test("after step 2: A stands upright and held, sides still behind, header on the floor beside it, box away", () => {
    const faces = at(STEP_T[2]);
    const back = bounds(of(faces, "back"));
    expect(back.y[1] - back.y[0]).toBeCloseTo(D.Hb, 3);
    expect(back.y[0]).toBeGreaterThan(400);
    const r = bounds(of(faces, "side-right"));
    const l = bounds(of(faces, "side-left"));
    for (const b of [r, l]) {
      expect(b.z[1]).toBeLessThan(ZP - D.tb + 0.01);
      expect(b.x[1] - b.x[0]).toBeCloseTo(D.Dp, 3);
    }
    expect(l.z[1]).toBeLessThan(r.z[0]); // one behind the other, never in one plane
    const header = bounds(of(faces, "header"));
    expect(header.y).toEqual([expect.closeTo(0, 3), expect.closeTo(HEADER.t, 3)]); // lying on the floor
    expect(header.z[0]).toBeGreaterThan(D.Dp / 2); // in front of the stand, out of the way of the sides
    expect(of(faces, "box").every((f) => !f.shown)).toBe(true);
  });

  test("assembled: every board is where the drawing has it", () => {
    const done = at(DUR);
    const side = bounds(of(done, "side-right"));
    expect(side.x).toEqual([expect.closeTo(D.W / 2, 3), expect.closeTo(D.W / 2 + D.ts, 3)]);
    expect(side.z).toEqual([expect.closeTo(ZP, 3), expect.closeTo(ZP + D.Dp, 3)]);
    expect(side.y).toEqual([expect.closeTo(0, 3), expect.closeTo(D.Hs, 3)]);
    const left = bounds(of(done, "side-left"));
    expect(left.x[1]).toBeCloseTo(-D.W / 2, 3);
    expect(left.z[1]).toBeCloseTo(ZP + D.Dp, 3);
    D.L.forEach((L, i) => {
      const shelf = bounds(of(done, `shelf-${i}`));
      expect(shelf.y[1]).toBeCloseTo(L, 3);
      expect(shelf.z).toEqual([expect.closeTo(ZP, 3), expect.closeTo(ZP + D.sd, 3)]);
      expect(shelf.x).toEqual([expect.closeTo(-D.W / 2, 3), expect.closeTo(D.W / 2, 3)]);
      const lip = bounds(of(done, `lip-${i}`));
      expect(lip.y[1]).toBeGreaterThan(L + D.lip - D.sT - 1);
      expect(lip.z[1] - lip.z[0]).toBeCloseTo(D.lt, 3);
    });
    const base = bounds(of(done, "base"));
    expect(base.y[0]).toBeCloseTo(0, 0);
    expect(base.y[1]).toBeLessThanOrEqual(D.L[0] + 0.01);
    const header = bounds(of(done, "header"));
    expect(header.y).toEqual([expect.closeTo(HEADER.bottom, 3), expect.closeTo(HEADER.bottom + HEADER.h, 3)]);
    expect(header.x).toEqual([expect.closeTo(-D.W / 2, 3), expect.closeTo(D.W / 2, 3)]);
    expect(header.z[0]).toBeGreaterThanOrEqual(ZP - 0.01);
  });

  test("every product stands on its shelf, between the sides, behind the lip and below the shelf above", () => {
    const done = at(DUR);
    D.L.forEach((L, i) => {
      const lip = bounds(of(done, `lip-${i}`));
      for (let j = 0; j < 3; j++) {
        const p = bounds(of(done, `product-${i}-${j}`));
        expect(p.y[0]).toBeCloseTo(L, 3);
        if (i < 2) expect(p.y[1]).toBeLessThan(D.L[i + 1] - D.sT);
        expect(p.x[0]).toBeGreaterThan(-D.W / 2);
        expect(p.x[1]).toBeLessThan(D.W / 2);
        expect(p.z[0]).toBeGreaterThan(ZP);
        expect(p.z[1]).toBeLessThan(lip.z[0]);
      }
    });
  });

  test("all the way through (1600 frames): no part goes through another, nothing under the floor, no jumps", () => {
    const problems = audit({ frames: 1600 });
    expect(problems.slice(0, 5)).toEqual([]);
  });

  test("nothing fades but the empty box: it fades out as it starts to slide and is gone before it leaves the stage (owner 2026-12-11)", () => {
    expect(parts.every((p) => !("opacity" in p))).toBe(true);
    const faded = parts.filter((p) => p.fade).map((p) => p.name);
    expect(faded.length).toBeGreaterThan(0);
    expect(faded.every((n) => n.startsWith("box") || n === "shadow-box")).toBe(true);
    const boxPart = parts.find((p) => p.name === "box-bottom");
    expect(boxPart.fade(BOX_FADE[0] - 0.01)).toBe(1);
    expect(boxPart.fade(BOX_FADE[1])).toBeLessThan(0.01);
    expect(-boxDx(BOX_FADE[1])).toBeLessThan(400); // gone while it has moved less than 40 cm
    for (let n = 0; n <= 400; n++) {
      const t = (DUR * n) / 400;
      for (const f of at(t))
        if (!f.shown) {
          // the empty box far to the left, or goods still waiting far to the right
          if (f.part.startsWith("product")) expect(bounds([f]).x[0], `t=${t}`).toBeGreaterThan(1500);
          else {
            expect(f.part.startsWith("box") || f.part === "shadow-box").toBe(true);
            expect(t, `t=${t}`).toBeGreaterThanOrEqual(BOX_FADE[1] - 0.05);
          }
        }
    }
  });

  test("hinges: every folding board turns about a fixed line of the board it hangs on", () => {
    // [child, parent, two points of the hinge line in the child's own frame]
    const W = D.W / 2;
    const lines = [
      ...D.L.map((_, i) => [`shelf-${i}`, "back", [-W, 0, 0], [W, 0, 0]]),
      ...D.L.map((_, i) => [`lip-${i}`, `shelf-${i}`, [-W, 0, 0], [W, 0, 0]]),
      ["base", "shelf-0", [-W, 0, 0], [W, 0, 0]],
    ];
    for (const [child, parent, ...pts] of lines) {
      const inParent = (t) => {
        const rel = mul(invRigid(poseAt(part(parent), t)), poseAt(part(child), t));
        return pts.map((q) => apply(rel, q));
      };
      const ref = inParent(0);
      let drift = 0;
      for (let n = 1; n <= 200; n++)
        inParent((DUR * n) / 200).forEach((q, k) => q.forEach((v, m) => (drift = Math.max(drift, Math.abs(v - ref[k][m])))));
      expect(drift, `${child} on ${parent}`).toBeLessThan(0.01);
    }
    // the sides turn about the vertical edge of the back (their crease rolls flat behind it, so only x and the
    // direction of the line are fixed)
    for (const [name, s] of [
      ["side-right", 1],
      ["side-left", -1],
    ])
      for (let n = 0; n <= 200; n++) {
        const t = (DUR * n) / 200;
        const rel = mul(invRigid(poseAt(part("back"), t)), poseAt(part(name), t));
        const a = apply(rel, [0, 0, 0]);
        const b = apply(rel, [0, D.Hs, 0]);
        expect(a[0]).toBeCloseTo((s * D.W) / 2, 3);
        expect(b[0] - a[0]).toBeCloseTo(0, 3);
        expect(b[2] - a[2]).toBeCloseTo(0, 3);
      }
  });

  test("steps follow one another in the instruction order", () => {
    const legs = [
      [TL.open[1][0], TL.open[-1][1]], // the two lids, together
      TL.rise,
      TL.stand,
      [TL.header[0], TL.header[4]],
      TL.slide,
      ...[2, 1, 0].map((i) => [TL.shelf[i][0], TL.shelf[i][2]]),
      TL.side[-1],
      TL.side[1],
      TL.down,
      TL.base,
      [TL.install[0], TL.install[4]],
      [TL.products, DUR],
    ];
    // each movement starts after the one before has started and is at least half done (they flow into each other;
    // that nothing touches meanwhile is the collision audit's job)
    for (let k = 1; k < legs.length; k++) {
      const [a0, a1] = legs[k - 1];
      expect(legs[k][0], `leg ${k}`).toBeGreaterThanOrEqual(a0 + (a1 - a0) / 2 - 1e-9);
    }
    expect(STEP_T.every((s, i) => i === 0 || s > STEP_T[i - 1])).toBe(true);
    expect(STEP_T.map((s) => stepAt(s + 0.01))).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(DUR).toBeGreaterThan(25);
    expect(DUR + PRESENT).toBeLessThan(60);
  });

  test("resting parts lie on the floor: the header before it is fitted, the finished stand", () => {
    for (let t = TL.header[4]; t <= TL.install[0]; t += 0.2) expect(bounds(of(at(t), "header")).y[0]).toBeCloseTo(0, 3);
    expect(bounds(at(DUR).filter(isA)).y[0]).toBeCloseTo(0, 3); // the stand stands on the floor
  });

  test("camera: never inside the scene, never from below the floor", () => {
    const PERSPECTIVE = 1200; // px, .stand-stage
    let nearest = { z: -Infinity, at: "" };
    for (let n = 0; n <= 400; n++) {
      const t = (DUR * n) / 400;
      for (const [yaw, pitch] of [cameraAt(t), cameraAt(DUR, (PRESENT * n) / 400)].map((c) => [c[0], c[1]])) {
        expect(pitch).toBeLessThan(0);
        expect(pitch).toBeGreaterThan(-40);
        const V = viewMatrix(cameraAt(t));
        const a = (yaw * Math.PI) / 180;
        const b = (pitch * Math.PI) / 180;
        for (const f of at(t).filter((q) => q.shown))
          for (const c of f.corners) {
            const [x, y, z] = apply(V, c);
            const z1 = -x * Math.sin(a) + z * Math.cos(a);
            const z2 = (y * Math.sin(b) + z1 * Math.cos(b)) * 1.1; // .stand3d is scaled 1.1
            if (z2 > nearest.z) nearest = { z: z2, at: `t=${t.toFixed(1)} ${f.part}` };
          }
      }
    }
    expect(nearest.z, nearest.at).toBeLessThan(PERSPECTIVE - 300); // px towards the eye: well in front of it
    expect(S).toBeGreaterThan(0);
  });

  test("no flicker: no two visible faces of different boards lie in one plane facing the same way and overlap", () => {
    const normal = (c) => {
      const u = c[1].map((v, i) => v - c[0][i]);
      const v = c[3].map((x, i) => x - c[0][i]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n);
      return n.map((x) => x / l);
    };
    for (let k = 0; k <= 160; k++) {
      const t = (DUR * k) / 160;
      const info = at(t)
        .filter((f) => f.shown)
        .map((f) => {
          const n = normal(f.corners);
          return { f, n, d: n.reduce((s, x, i) => s + x * f.corners[0][i], 0) };
        });
      for (let i = 0; i < info.length; i++)
        for (let j = i + 1; j < info.length; j++) {
          const a = info[i];
          const b = info[j];
          if (a.f.part === b.f.part) continue;
          const pair = [a.f.part, b.f.part].sort().join("+");
          if (/^lip-(\d)\+shelf-\1$/.test(pair) || /^(base\+lip-0|base\+shelf-0|back\+side-\w+)$/.test(pair)) continue;
          if (a.n.reduce((s, x, q) => s + x * b.n[q], 0) < 0.999) continue;
          if (a.n[1] < -0.999) continue; // facing the floor: never seen
          if (Math.abs(a.d - b.d) > 1) continue;
          const axes = [a, b].flatMap(({ f: q }) =>
            [1, 3].map((m) => {
              const d = q.corners[m].map((v, w) => v - q.corners[0][w]);
              const l = Math.hypot(...d);
              return d.map((v) => v / l);
            }),
          );
          const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
          const depth = Math.min(
            ...axes.map((ax) => {
              const pa = a.f.corners.map((c) => dot(c, ax));
              const pb = b.f.corners.map((c) => dot(c, ax));
              return Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
            }),
          );
          expect(depth > 1, `t=${t}: ${a.f.part}/${a.f.cls} and ${b.f.part}/${b.f.cls}`).toBe(false);
        }
    }
  });

  test("the products come in only after the header is in, from beside the picture", () => {
    for (let t = 0; t < TL.products; t += 0.25) expect(of(at(t), "product").every((f) => !f.shown)).toBe(true);
    expect(TL.products).toBeGreaterThanOrEqual(TL.install[4]);
    expect(PRODUCT.fromX).toBeGreaterThan(1500);
    expect(PRODUCT.gap + PRODUCT.w / 2).toBeLessThan(D.W / 2);
  });
});
