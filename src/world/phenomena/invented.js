// The landmarks of a generated sky: picks a few by its seed and finds free places for them.
import { CatmullRomCurve3 } from 'three';
import { cos, floor, min, sin, TAU, v3 } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { COMPANIONS, VISITORS } from '../../data/phenomena.js';
import { LANDMARK, SPREAD } from '../../data/scale.js';

const APART = 8500 * SPREAD; // how far landmarks keep from each other and from the worlds, if there is room
const REACH = 42000 * SPREAD; // how far out they may lie
const FLAT = 0.24; // and how far up and down, as a share of that
const TAIL = 3700 * LANDMARK; // half the length of a comet's tail, which needs room as well
const TRIES = { place: 60, loop: 16 };

/** @typedef {import('./index.js').Entry} Entry */

/** Knows what is taken: spaces are balls of the radius `space` around `position` */
function createFinder(random, world) {
  const taken = world.bodies.map(({ position, radius }) => ({ position, space: radius + APART }));
  return {
    /** a free place, or the one with the most room */
    place() {
      let best = null;
      let most = -Infinity;
      for (let attempt = 0; attempt < TRIES.place; attempt++) {
        const p = random.ball(v3()).multiply(v3(REACH, REACH * FLAT, REACH));
        const free = min(...taken.map((t) => p.distanceTo(t.position) - t.space));
        if (free > most) [best, most] = [p, free];
        if (free > 0) break;
      }
      taken.push({ position: best, space: APART });
      return best;
    },
    /** a wide loop around everything, up and down. Out of a few it takes the one that keeps farthest away from the rest, together with the tail */
    loop() {
      const away = v3();
      let best = null;
      let most = -Infinity;
      for (let attempt = 0; attempt < TRIES.loop; attempt++) {
        const loop = Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * TAU;
          const r = random.span(12000, 30000) * SPREAD;
          return v3(cos(a) * r, random.span(-7000, 7000) * SPREAD, sin(a) * r);
        });
        const way = new CatmullRomCurve3(loop, true, 'centripetal').getPoints(120);
        const tail = way.map((p) => away.subVectors(p, world.sun.position).setLength(TAIL).add(p).clone());
        const free = min(...taken.flatMap(({ position, space }) => [...way, ...tail].map((p) => p.distanceTo(position) - space)));
        if (free > most) [best, most] = [loop, free];
      }
      return best.map((p) => p.toArray());
    },
  };
}

/**
 * some visitors that stand still, and the companions, which travel
 * @returns {Entry[]}
 */
export function inventLandmarks(seed, world) {
  const random = createRandom(seed * 7919 + 13);
  const find = createFinder(random, world);
  const pool = /** @type {Entry[]} */ ([...VISITORS]);
  const companions = /** @type {Entry[]} */ (COMPANIONS);
  const entries = [];
  const count = 3 + floor(random() * 3);
  for (let i = 0; i < count; i++) {
    const [visitor] = pool.splice(floor(random() * pool.length), 1);
    const entry = {
      ...visitor,
      id: `${visitor.kind}-${seed}`,
      position: find.place(),
      turn: [random.span(-0.6, 0.6), random() * 6, random.span(-0.6, 0.6)],
    };
    if (visitor.kind === 'wormhole') entry.exit = find.place();
    entries.push(entry);
  }
  for (const companion of companions) {
    const entry = { ...companion, id: `${companion.id}-${seed}` };
    if (companion.kind === 'comet') Object.assign(entry, { path: find.loop(), start: random() });
    entries.push(entry);
  }
  return entries;
}
