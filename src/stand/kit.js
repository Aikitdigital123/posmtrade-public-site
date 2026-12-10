// Small math kit for the 3D stand: 4×4 matrices (column-major like CSS matrix3d), easing and keyframe tracks.
// No library: the whole stand runs on plain numbers so the page stays light.

export const RAD = Math.PI / 180;
export const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
export const chain = (...ms) => ms.reduce((a, b) => mul(a, b), ID);
export const tr = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
export const sc = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
export const rx = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
};
export const ry = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
};
export const rz = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
};
export const apply = (m, [x, y, z], w = 1) => [
  m[0] * x + m[4] * y + m[8] * z + m[12] * w,
  m[1] * x + m[5] * y + m[9] * z + m[13] * w,
  m[2] * x + m[6] * y + m[10] * z + m[14] * w,
];
// inverse of a rigid motion (rotation + translation)
export function invRigid(m) {
  const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];
  const t = apply(r, [m[12], m[13], m[14]], 1);
  r[12] = -t[0];
  r[13] = -t[1];
  r[14] = -t[2];
  return r;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
// smooth start and stop (no jerk): quintic smootherstep
export const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
export const e = (t, a, b) => ease(seg(t, a, b));
export const lerp = (a, b, k) => a + (b - a) * k;
export const lerp3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// A path through keyed values: [[t, value], ...]; every leg eases in and out (the part stops at every key,
// which is exactly how a hand moves a board: lift – stop – carry – stop – set down).
export function track(keys) {
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      const [t1, v1] = keys[i];
      if (t <= t1) {
        const [t0, v0] = keys[i - 1];
        const k = ease(seg(t, t0, t1));
        return Array.isArray(v0) ? lerp3(v0, v1, k) : lerp(v0, v1, k);
      }
    }
    return keys[keys.length - 1][1];
  };
}

// A smooth curve through keys (camera): monotone cubic per channel – no overshoot, no sudden change of direction.
export function smoothTrack(keys) {
  const n = keys.length;
  const dim = Array.isArray(keys[0][1]) ? keys[0][1].length : 0;
  const ch = (i, d) => (dim ? keys[i][1][d] : keys[i][1]);
  const tangents = [];
  for (let d = 0; d < Math.max(1, dim); d++) {
    const m = [];
    for (let i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) {
        m.push(0);
        continue;
      }
      const s0 = (ch(i, d) - ch(i - 1, d)) / (keys[i][0] - keys[i - 1][0]);
      const s1 = (ch(i + 1, d) - ch(i, d)) / (keys[i + 1][0] - keys[i][0]);
      m.push(s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1)); // harmonic mean: monotone
    }
    tangents.push(m);
  }
  return (t) => {
    let i = 1;
    while (i < n - 1 && t > keys[i][0]) i++;
    const [t0] = keys[i - 1];
    const [t1] = keys[i];
    const h = t1 - t0;
    const u = clamp((t - t0) / h);
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
    const h10 = u ** 3 - 2 * u ** 2 + u;
    const h01 = -2 * u ** 3 + 3 * u ** 2;
    const h11 = u ** 3 - u ** 2;
    const at = (d) =>
      h00 * ch(i - 1, d) + h10 * h * tangents[d][i - 1] + h01 * ch(i, d) + h11 * h * tangents[d][i];
    return dim ? Array.from({ length: dim }, (_, d) => at(d)) : at(0);
  };
}
