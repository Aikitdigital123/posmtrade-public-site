// The 3D stand model itself (no browser needed): it is folded from one flat blank in the designer's order
// (shelves up, sides 90°, base down, header in, products on), every part ends where it belongs,
// nothing goes through the floor and the products stand on their shelves behind the lips.
import { expect, test } from "@playwright/test";
import {
  buildModel,
  D,
  facesAt,
  HEADER,
  PRODUCT,
  stepAt,
} from "../src/stand3d.js";

const parts = buildModel();
const at = (T) => facesAt(T, parts);
const bounds = (faces) => {
  const pts = faces.flatMap((f) => f.corners);
  const k = (i, fn) => fn(...pts.map((p) => p[i]));
  return {
    x: [k(0, Math.min), k(0, Math.max)],
    y: [k(1, Math.min), k(1, Math.max)],
    z: [k(2, Math.min), k(2, Math.max)],
  };
};
const of = (faces, name) =>
  faces.filter((f) => f.part === name || f.part.startsWith(`${name}-`));
const ZP = -D.Dp / 2 + D.tb;
const near = (a, b, eps = 0.01) => Math.abs(a - b) < eps;

test.describe("stand model", () => {
  test.skip(({ isMobile }) => isMobile, "model checks run once");

  test("has every part: back, 2 sides, 3 shelves with lips, base, header, 9 products", () => {
    const names = parts.map((p) => p.name);
    expect(names.filter((n) => n === "back")).toHaveLength(1);
    expect(names.filter((n) => n.startsWith("side-"))).toHaveLength(2);
    expect(names.filter((n) => n.startsWith("shelf-"))).toHaveLength(3);
    expect(names.filter((n) => n.startsWith("lip-"))).toHaveLength(3);
    expect(names.filter((n) => n === "base")).toHaveLength(1);
    expect(names.filter((n) => n === "header")).toHaveLength(1);
    expect(names.filter((n) => n.startsWith("product-"))).toHaveLength(9);
    const faces = at(1);
    for (const cls of [
      "p-back",
      "p-rear",
      "p-side",
      "p-side-in",
      "p-edge",
      "p-shelf",
      "p-strip",
      "p-base",
      "p-topper",
    ])
      expect(
        faces.some((f) => f.cls === cls),
        cls,
      ).toBe(true);
  });

  test("flat (step 1): back, sides, shelves, lips and base are one flat blank in the air", () => {
    const flat = at(0).filter(
      (f) => !f.part.startsWith("product-") && f.part !== "header",
    );
    const b = bounds(flat);
    expect(b.z[1] - b.z[0]).toBeLessThan(D.tb + D.ts + 1); // one sheet thick (back + sides)
    expect(b.y[0]).toBeGreaterThan(0); // nothing touches the floor
    expect(near(b.x[1], -b.x[0])).toBe(true); // symmetric
    expect(b.x[1]).toBeCloseTo(D.W / 2 + D.Dp, 3); // sides lie open to the left and right
    expect(
      at(0)
        .filter((f) => f.part.startsWith("product-"))
        .every((f) => f.opacity === 0),
    ).toBe(true);
  });

  test("assembled: every board is where the drawing has it", () => {
    const done = at(1);
    const side = bounds(of(done, "side-right"));
    expect(side.x[0]).toBeCloseTo(D.W / 2, 3);
    expect(side.x[1]).toBeCloseTo(D.W / 2 + D.ts, 3);
    expect(side.z[0]).toBeCloseTo(ZP, 3);
    expect(side.z[1]).toBeCloseTo(ZP + D.Dp, 3);
    expect(side.y).toEqual([expect.closeTo(0, 3), expect.closeTo(D.Hs, 3)]);
    D.L.forEach((L, i) => {
      const shelf = bounds(of(done, `shelf-${i}`));
      expect(shelf.y[1]).toBeCloseTo(L, 3); // shelf top at its level
      expect(shelf.z).toEqual([
        expect.closeTo(ZP, 3),
        expect.closeTo(ZP + D.sd, 3),
      ]);
      expect(shelf.x).toEqual([
        expect.closeTo(-D.W / 2, 3),
        expect.closeTo(D.W / 2, 3),
      ]); // between the sides
      const lip = bounds(of(done, `lip-${i}`));
      expect(lip.y[1]).toBeGreaterThan(L + D.lip - D.sT - 1); // lip stands up at the front edge
      expect(lip.z[1]).toBeCloseTo(ZP + D.sd, 3); // flush with the shelf's front edge
      expect(lip.z[1] - lip.z[0]).toBeCloseTo(D.lt, 3);
    });
    const base = bounds(of(done, "base"));
    expect(base.y[0]).toBeCloseTo(0, 0); // base reaches the floor
    expect(base.y[1]).toBeLessThanOrEqual(D.L[0] + 0.01);
    const header = bounds(of(done, "header"));
    expect(header.y).toEqual([
      expect.closeTo(HEADER.bottom, 3),
      expect.closeTo(HEADER.bottom + HEADER.h, 3),
    ]);
    expect(header.x).toEqual([
      expect.closeTo(-D.W / 2, 3),
      expect.closeTo(D.W / 2, 3),
    ]);
    expect(header.z[0]).toBeGreaterThanOrEqual(ZP - 0.01); // in front of the back panel, in its slot
  });

  test("every product stands on its shelf, between the sides, behind the lip and below the shelf above", () => {
    const done = at(1);
    D.L.forEach((L, i) => {
      for (let j = 0; j < 3; j++) {
        const p = bounds(of(done, `product-${i}-${j}`));
        expect(p.y[0]).toBeCloseTo(L, 3);
        if (i < 2) expect(p.y[1]).toBeLessThan(D.L[i + 1] - D.sT);
        expect(p.x[0]).toBeGreaterThan(-D.W / 2);
        expect(p.x[1]).toBeLessThan(D.W / 2);
        expect(p.z[0]).toBeGreaterThan(ZP);
        expect(p.z[1]).toBeLessThan(ZP + D.sd - D.lt); // behind the lip
      }
    });
    expect(PRODUCT.gap + PRODUCT.w / 2).toBeLessThan(D.W / 2);
    expect(at(1).every((f) => f.opacity === 1)).toBe(true);
  });

  test("all the way through: nothing goes through the floor, products only after the header", () => {
    for (let k = 0; k <= 200; k++) {
      const T = k / 200;
      const faces = at(T);
      expect(bounds(faces).y[0], `T=${T}`).toBeGreaterThan(-0.5);
      if (T < 0.85)
        expect(
          faces
            .filter((f) => f.part.startsWith("product-"))
            .every((f) => f.opacity === 0),
        ).toBe(true);
    }
  });

  test("steps follow the instruction order", () => {
    expect(stepAt(0)).toBe(0);
    expect([0.1, 0.3, 0.42, 0.6, 0.95].map(stepAt)).toEqual([1, 2, 3, 4, 5]);
    // step 2: shelves up, sides still open; step 3: sides folded; step 4: base down; step 5: header in
    const side = (T) => bounds(of(at(T), "side-right")).x[1];
    expect(side(0.2)).toBeCloseTo(D.W / 2 + D.Dp, 3);
    expect(side(0.34)).toBeCloseTo(D.W / 2 + D.ts, 3);
    expect(bounds(of(at(0.34), "base")).y[0]).toBeGreaterThan(200); // base still up
    expect(bounds(of(at(0.47), "base")).y[0]).toBeCloseTo(0, 0);
    expect(bounds(of(at(0.47), "header")).x[0]).toBeLessThan(-D.W); // header still beside the stand
  });
});
