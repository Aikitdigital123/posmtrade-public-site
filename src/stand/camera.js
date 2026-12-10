// The camera's angle during the assembly: [yaw°, pitch°] keyed to the timeline – a slow, steady drift round the
// stand (a little more from the side while the sides swing out), never a jump. What it looks at and how close is
// planned per screen in src/stand3d.js (it frames everything drawn in the seconds around each moment).
// After the assembly: one slow turn round the finished stand, then the front.

import { e, smoothTrack } from "./kit.js";
import { DUR } from "./model.js";

const KEYS = [
  [0, [-24, -26]], // from above onto the box
  [3, [-28, -22]],
  [7, [-34, -16]], // A stands up
  [10, [-32, -13]], // the shelves
  [14.4, [-44, -13]], // a little more from the side: the sides swing round
  [17.5, [-40, -12]],
  [20, [-30, -12]], // the header goes in
  [24, [-22, -12]], // the products come in from the right
  [DUR, [-28, -11]],
];
const path = smoothTrack(KEYS);

export const PRESENT = 11; // s: one turn round the finished stand, then the front
export const FRONT = [-8, -6, 0.88, 0, 780, 0];

// [yaw, pitch, zoom, focus x, y, z] at assembly time t (s); `p` = seconds since the stand was finished.
// Zoom and focus here are only a starting point: the page fits them to its screen.
export function cameraAt(t, p = 0) {
  const [yaw, pitch] = path(Math.min(t, DUR));
  if (t < DUR || p <= 0) return [yaw, pitch, 1, 0, 780, 0];
  const turn = e(p, 0, 9);
  const front = e(p, 8.5, PRESENT);
  return [yaw + 360 * turn + (FRONT[0] - yaw) * front, pitch + (FRONT[1] - pitch) * front, 1, 0, 780, 0];
}
