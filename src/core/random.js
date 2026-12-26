// Repeatable random numbers. The same seed always builds the same world and the same animal.
import { v3 } from './math.js';

export function createRandom(seed) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.span = (a, b) => a + (b - a) * next();
  /** begins anew, as if it had been made with that seed */
  next.restart = (from) => (seed = from);
  next.pick = (list) => list[Math.floor(next() * list.length)];
  /** a random point inside the unit ball */
  next.ball = (out = v3()) => {
    do out.set(next.span(-1, 1), next.span(-1, 1), next.span(-1, 1));
    while (out.lengthSq() > 1 || out.lengthSq() < 0.01);
    return out;
  };
  return next;
}

/** for building the world. 1986 is the year OutRun reached the arcades */
export const random = createRandom(1986);
/** for things that may differ every time you play */
export const chance = createRandom((Date.now() ^ 0x5bd1e995) | 0);
