// The portions of food, the thing that the rules count. Each is one row in these columns: what it is doing, where it belongs and where it really is.
// The other files in this folder read and write them: motion.js moves them, hunt.js catches them, lights.js and singles.js draw them.
import { hypot, sqrt, TAU, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

export const FREE = 0; // at home in its swarm
export const DRAWN = 1; // on its way into the mouth
export const HERDED = 2; // held in a ball before the nose of a singer
export const EATEN = 3;

/** @typedef {ReturnType<typeof createPortions>} Portions */

export function createPortions(count) {
  const column = () => new Float32Array(count);
  const portions = {
    count,
    /** The point from which all places are counted, somewhere near the eye. Far out in space the numbers are too rough for small animals */
    base: v3(),
    /** what it is doing: FREE, DRAWN, HERDED or EATEN */
    mood: new Uint8Array(count).fill(EATEN),
    /** 0: it is only a light. Otherwise it is seen as animals, and this is the number of their kind, see singles.js */
    dressed: new Uint8Array(count),
    /** where it belongs at this moment, and how fast that place moves */
    home: { x: column(), y: column(), z: column(), vx: column(), vy: column(), vz: column() },
    /** where it really is */
    at: { x: column(), y: column(), z: column() },
    /** how far it has been pulled away from home. It drifts back */
    pulled: { x: column(), y: column(), z: column() },
    /** its own round through the swarm: distance from the middle, height, angle, how fast, in shares of the swarm */
    orbit: { wide: column(), high: column(), angle: column(), fast: column() },
    /** seconds in its mood */
    age: column(),
    /** seconds from the moment it was caught until it reaches the lips */
    span: column(),
    /** 0..1, decides about its colour */
    hue: column(),
    /** a number of its own, so that they do not all sway and twinkle at once */
    phase: column(),
    /** 1: it is stunned. Its animals hang where they are and do not flee, see helped.js */
    still: new Uint8Array(count),

    /** it starts anew in its swarm */
    renew(i) {
      const { mood, age, pulled, still } = portions;
      mood[i] = FREE;
      age[i] = still[i] = 0;
      pulled.x[i] = pulled.y[i] = pulled.z[i] = 0;
    },
    /** it is free again. It starts from where it is, and drifts home */
    release(i) {
      const { mood, home, at, pulled } = portions;
      mood[i] = FREE;
      pulled.x[i] += at.x[i] - home.x[i];
      pulled.y[i] += at.y[i] - home.y[i];
      pulled.z[i] += at.z[i] - home.z[i];
      home.x[i] = at.x[i];
      home.y[i] = at.y[i];
      home.z[i] = at.z[i];
    },
    /** units between it and a place in the world */
    distanceTo(i, { x, y, z }) {
      const { base, at } = portions;
      return hypot(at.x[i] + base.x - x, at.y[i] + base.y - y, at.z[i] + base.z - z);
    },
    /** the base has moved, and all places move by this in return */
    shift(by) {
      for (const { x, y, z } of [portions.home, portions.at])
        for (let i = 0; i < count; i++) {
          x[i] += by.x;
          y[i] += by.y;
          z[i] += by.z;
        }
    },
  };

  const { orbit, hue, phase } = portions;
  const spot = v3();
  for (let i = 0; i < count; i++) {
    chance.ball(spot);
    orbit.wide[i] = sqrt(spot.x * spot.x + spot.z * spot.z);
    orbit.high[i] = spot.y * 0.6;
    orbit.angle[i] = chance() * TAU;
    orbit.fast[i] = chance.span(0.6, 1.4);
    hue[i] = chance();
    phase[i] = chance() * TAU;
  }
  return portions;
}
