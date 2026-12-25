// The way of a comet: a smooth loop through given places. Where a world stands too close to it, it swings aside.
import { CatmullRomCurve3 } from 'three';
import { exp, floor, max, round, v3 } from '../../../core/math.js';

const STEPS = 2400; // so many places along the loop are looked at
/** how far the way keeps from the ground of a world, and from its rings, and how long it takes to swing aside for that. Both in radii of what it goes round */
const AROUND = { free: 1, long: 3 };

/** @param {number[][]} places [x, y, z] of each */
function createLoop(places) {
  const loop = new CatmullRomCurve3(
    places.map(([x, y, z]) => v3(x, y, z)),
    true,
    'centripetal',
  );
  loop.arcLengthDivisions = STEPS;
  return loop;
}

/**
 * worlds: all of the voyage. Worlds are much larger here than in truth, compared with the space between them, so even the real way of a comet may lead through one
 * @param {number[][]} places
 */
export function createPath(places, worlds) {
  const loop = createLoop(places);
  const whole = loop.getLength();
  const detours = [];
  /** the place at a share of the way, 0 to 1 */
  function at(share, out = v3()) {
    loop.getPointAt(share - floor(share), out);
    for (const { middle, wide, aside } of detours) {
      const far = share - middle;
      out.addScaledVector(aside, exp(-(((far - round(far)) / wide) ** 2)));
    }
    return out;
  }
  const seen = Array.from({ length: STEPS }, (_, i) => ({ share: i / STEPS, place: at(i / STEPS) }));
  const p = v3();
  /** where the way comes closest to a place */
  function closestTo(place) {
    const far = ({ place: here }) => here.distanceToSquared(place);
    let { share } = seen.reduce((best, step) => (far(step) < far(best) ? step : best));
    for (let step = 4 / STEPS; step > 1e-7; step /= 2)
      for (const next of [share - step, share + step]) if (at(next, p).distanceTo(place) < at(share).distanceTo(place)) share = next;
    return share;
  }
  for (const { position, radius, ring } of worlds) {
    const size = max(radius, ring?.outer ?? 0);
    const middle = closestTo(position);
    const aside = at(middle).sub(position);
    const missing = size * (1 + AROUND.free) - aside.length();
    if (missing > 0) detours.push({ middle, wide: (size * AROUND.long) / whole, aside: aside.setLength(missing) });
  }
  return {
    /** how long it is */
    whole,
    at,
    /** which way it leads there */
    along: (share, out = v3()) =>
      at(share + 0.1 / STEPS, out)
        .sub(at(share - 0.1 / STEPS, p))
        .normalize(),
  };
}
