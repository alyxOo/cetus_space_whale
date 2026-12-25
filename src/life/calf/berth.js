// The place of a calf: a point on a cylinder round the body of its mother. angle: how far round, along: how far ahead of her middle, gap: free water
// between the two, both as shares of her length. So it can change sides, slip under her tail to drink or hide below her, and never swims through her.
import { Vector3 } from 'three';
import { abs, asin, atan2, clamp, cos, damp, hypot, lerp, max, min, PI, sin, smoothstep, sqrt, TAU } from '../../core/math.js';
import { NOSE, PART, reach, taper } from '../steering.js';

export const SMALLEST_GAP = 0.006; // of the mother's length
const STATIONS = [-0.45, -0.32, -0.2, -0.08, 0.03, 0.14, 0.25, 0.34, 0.41]; // where along a calf its distance to her is measured
const BLUNT = { spermwhale: 0.05 }; // how much higher its forehead is than that of a slender body, as a share of its own length
const DETOUR = [0.19, 0.5]; // lengths of the mother: so far a small one makes way for her fins, and a grown one. It never leaves her side because of them
const ROUND = 1.15; // radians a second, so fast it swims round her
const ALONG = 0.22; // lengths of the mother a second
const EARLY = 1.6; // half heights of the mother. So much before she lies on the ground it swims as if she did already
// where the parts of a mammal begin in its outline: first comes the body, then both side fins
const FIN = PART;
const TAIL_FIN = 3 * PART;

const direction = new Vector3();

/** @param {import('./pair.js').Pair} pair */
export function createBerth(pair, random) {
  const { L, habits } = pair;
  const place = { angle: 0, along: 0, gap: 0 }; // where it is
  const aim = { angle: 0, along: 0, gap: 0 }; // where it wants to be
  let side = habits.side ?? (random() < 0.5 ? 1 : -1); // 1 is her right
  let swept = 0; // 1 while her fins sweep through the water around her
  let lowest = -1; // the sine of the lowest angle at which it does not get into the ground. -1: there is room below her

  /** Skin to skin: how far apart the two middles are then. x, y: the side of the mother on which it swims, right and up */
  function touching(x, y) {
    const { mother, body, tilt } = pair;
    const way = direction.set(-x, y, 0).applyQuaternion(pair.frame);
    const thick = reach(mother, way.x, way.y, way.z);
    const small = reach(body, way.x, way.y, way.z);
    const ratio = body.length / L;
    const blunt = (BLUNT[mother.species] ?? 0) * body.length;
    let widest = 0;
    for (const z of STATIONS) {
      const along = place.along + z * ratio;
      if (along < -0.57 || along > 0.42) continue;
      // when it points its nose up at her, the nose comes closest. And her tail stock moves up and down with every stroke
      const stroke = abs(y) * 0.055 * L * (NOSE - along) ** 2;
      widest = max(widest, thick * taper(along) + stroke + small * taper(z) + (z > 0.3 ? blunt : 0) - z * body.length * sin(tilt) * y);
    }
    return widest;
  }
  /** the same for side fins, tails and back fins, which reach much farther than the skin */
  function pastFins(x, y) {
    const { mother, body, hers, its, tilt } = pair;
    const roll = mother.lean + mother.turned;
    const c = cos(roll);
    const s = sin(roll);
    const right = x * c - y * s;
    const up = x * s + y * c;
    const turn = body.lean + body.turned - roll;
    const ct = cos(turn);
    const st = sin(turn);
    const m = hers.size;
    const k = its.size;
    let far = 0;
    for (let j = 0; j < k.length; j += PART) {
      const lifted = k[j + 2] * tilt;
      const px = k[j] * ct + k[j + 1] * st - s * lifted;
      const py = k[j + 1] * ct - k[j] * st + c * lifted;
      const pz = k[j + 2] + place.along * L;
      const w = hypot(k[j + 3] * ct, k[j + 4] * st);
      const h = hypot(k[j + 3] * st, k[j + 4] * ct);
      for (let i = j ? 0 : PART; i < m.length; i += PART) {
        // a little larger, because this way of reckoning cuts the corners
        const sw = 1.08 * (m[i + 3] + w);
        const sh = 1.08 * (m[i + 4] + h);
        const dx = (px - m[i]) / sw;
        const dy = (py - m[i + 1]) / sh;
        const dz = (pz - m[i + 2]) / (1.08 * (m[i + 5] + k[j + 5]));
        // where the way out from her middle leaves the room that this fin needs
        const rx = right / sw;
        const uy = up / sh;
        const a = rx * rx + uy * uy;
        const b = rx * dx + uy * dy;
        const inside = b * b - a * (dx * dx + dy * dy + dz * dz - 1);
        if (inside > 0) far = max(far, (sqrt(inside) - b) / a);
      }
    }
    return far;
  }
  /** between her side fins and her tail fin there is room for a calf, even while she rolls over */
  function behindFins() {
    const m = pair.hers.rest;
    return (m[FIN + 2] - m[FIN + 5] + m[TAIL_FIN + 2] + m[TAIL_FIN + 5]) / (2 * L) - pair.its.rest[2] / L;
  }

  /** where it wants to be, or, where the ground is in the way, as low as it gets on that side of her where it is */
  function aimOver() {
    if (sin(aim.angle) >= lowest) return aim.angle;
    const now = atan2(sin(place.angle), cos(place.angle));
    const least = asin(lowest);
    const to = abs(now) < PI / 2 ? least : now > 0 ? PI - least : -PI - least;
    return place.angle + to - now;
  }

  const berth = {
    place,
    /** high: units from the middle of the mother to the ground */
    keepOver(high) {
      const { mother, body } = pair;
      const soon = max(min(high, mother.depth), high - EARLY * mother.depth);
      lowest = clamp((1.5 * body.depth - soon) / (mother.depth + body.depth), -1, 0.8);
    },
    /** how far round it still has to go, in radians */
    get left() {
      return aim.angle - place.angle;
    },
    /** it has reached its place, or nearly */
    get isThere() {
      return abs(aim.angle - place.angle) < 0.3 && abs(aim.along - place.along) < 0.06;
    },
    changeSide() {
      side = -side;
    },
    /** Sends it to a place round her body, the short way. sway: it never comes out at the same point twice */
    goTo({ angle, along, gap }, sway = 0.02) {
      let to = side > 0 ? angle : PI - angle;
      while (to - place.angle > PI) to -= TAU;
      while (to - place.angle < -PI) to += TAU;
      aim.angle = to;
      aim.along = along + random.span(-sway, sway);
      aim.gap = gap;
    },
    /** sends it once round her. way: 1 or -1 */
    circle(way, gap) {
      aim.angle = place.angle + TAU * way;
      aim.gap = gap;
    },
    /** it is there at once */
    jump() {
      Object.assign(place, aim);
    },
    /** where it is now, in case somebody else has moved it. local: seen from her middle */
    findFrom(local) {
      place.angle = atan2(local.y, -local.x);
      place.along = clamp(local.z / L, -0.5, 0.4);
    },
    /**
     * One step on the way to where it wants to be. quick: how much it hurries, 1 is calm. wave: 0..2, it sways gently in her wave.
     * Returns how far round it still had to go
     */
    glide(dt, quick, wave) {
      const { mother } = pair;
      const left = aimOver() - place.angle;
      const hurry = sin(place.angle) < lowest - 0.05 ? max(quick, 2.5) : quick; // out of the way before she lies down
      place.angle += clamp(left * 1.6 * hurry, -ROUND * hurry, ROUND * hurry) * dt;
      const sweep = max(smoothstep(0.3, 0.8, abs(mother.turnedSpeed)), smoothstep(0.3, 0.6, abs(mother.lean)));
      swept = damp(swept, sweep, sweep > swept ? 5 : 0.7, dt);
      const along = lerp(aim.along, behindFins(), swept);
      const pace = ALONG * quick + 0.4 * swept;
      place.along += clamp((along - place.along) * (1.5 + 2 * swept), -pace, pace) * dt;
      // it keeps a little more room while it moves round her
      const room = aim.gap + 0.05 * smoothstep(0.1, 0.6, abs(left)) + 0.008 * wave;
      place.gap = damp(place.gap, room, 1.8, dt);
      return left;
    },
    /** The middle of the calf at this place, seen from the middle of its mother. closely: skin to skin, even where her fins are in the way */
    locate(out, closely = false) {
      const x = cos(place.angle);
      const y = sin(place.angle);
      const widest = touching(x, y);
      let d = widest + max(place.gap, SMALLEST_GAP) * L;
      if (!closely) d = max(d, min(pastFins(x, y) + SMALLEST_GAP * L, widest + lerp(DETOUR[0], DETOUR[1], pair.age) * L));
      return out.set(-x * d, y * d, place.along * L);
    },
  };
  return berth;
}
