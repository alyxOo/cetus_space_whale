// What somebody can mean who points in a direction: animals, food, gates, loops of fire, landmarks and worlds. The small thing in front wins over the large one
// behind it.
import { acos, asin, clamp, max, min, v3 } from '../../core/math.js';
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';

const GRIP = 1.5; // what it has caught already holds this much longer
const COST = { animal: 0, food: 0.04, gate: 0.08, loop: 0.1, sight: 0.14, world: 0.18 }; // who wins when several are close
const SEEN = { animal: 1500, food: 1100, gate: 2600 }; // units. Beyond this they are too small to mean them

const to = v3();
const a = v3();
const b = v3();

/** one swims right into it: a cloud of gas, or the great sun */
export const isHollow = ({ gas, kind }) => !!gas || kind === 'greatSun';
/** the eye is in there. Nobody can point at it any more, and a click in there means a place */
const isAround = (sight, eye) => isHollow(sight) && sight.position.distanceTo(eye) < sight.radius;

/** worlds and landmarks have a name of their own */
const NAMES = {
  animal: ({ species }) => SPECIES[species].name,
  food: ({ food }) => texts.food[food.kind],
  gate: () => texts.hud.gate,
  loop: () => texts.hud.loop,
};
const nameOf = (kind, thing) => NAMES[kind]?.(thing) ?? thing.name;

/** loops: see loops.js. reach: how far it is to the ground of a close world, see depths.js. view: see pointing.js */
export function createFinder({ world, swarms, gates, loops, phenomena, life, flight, view, reach: reachGround }) {
  /** everything the finger could mean, as [kind, thing, radius] */
  function* around() {
    for (const group of life.groups)
      if (group.near) for (const { body } of group.members) if (!body.ghost) yield ['animal', body, body.length * 0.45];
    for (const swarm of swarms.list) if (swarm.left > 12) yield ['food', swarm, swarm.radius];
    for (const gate of gates.list) yield ['gate', gate, gate.radius];
    for (const loop of loops.list) yield ['loop', loop, loop.radius];
    for (const sight of phenomena.list) if (!isAround(sight, view.eye)) yield ['sight', sight, sight.radius];
    // whoever is in a sea has its world all around, and points at a place in there
    for (const body of world.bodies) if (body !== flight.sea) yield ['world', body, body.radius];
  }
  const placeOf = (kind, thing) => (kind === 'food' ? thing.center : kind === 'loop' ? thing.place : thing.position);
  /** it is above the ice while you are below it. No straight way leads there, and the one through a hole is known to the autopilot only */
  const isBeyondIce = (position) => !!flight.sea?.ice && world.sunk(position, flight.sea) <= 0;

  /** is a world in between? */
  function hidden(from, thing, far) {
    for (const body of world.bodies) {
      if (body === thing) continue;
      a.subVectors(body.position, from);
      const along = a.dot(b);
      if (along < 0 || along > far) continue;
      if (a.addScaledVector(b, -along).length() < body.radius * 0.97) return true;
    }
    return false;
  }

  /**
   * The best thing in a direction, or null. reach: how far beside it still counts, in radians. kinds: only these, held: what was caught already
   * @returns {import('../pointing.js').Goal | null}
   */
  function find(from, direction, reach, { kinds = null, held = null } = {}) {
    let best = null;
    let least = Infinity;
    for (const [kind, thing, radius] of around()) {
      if (kinds && !kinds.includes(kind)) continue;
      const position = placeOf(kind, thing);
      const far = to.subVectors(position, from).length();
      if (far > (SEEN[kind] ?? Infinity) || far < 1 || (kind in SEEN && isBeyondIce(position))) continue;
      to.divideScalar(far);
      const wide = asin(min(1, radius / far));
      const isHill = kind === 'world' && reachGround(thing, from, direction) < Infinity; // it stands higher than the ball that a world is from afar
      const beside = isHill ? 0 : max(0, acos(clamp(to.dot(direction), -1, 1)) - wide);
      const wider = thing === held ? reach * GRIP : reach;
      if (beside > wider) continue;
      const score = (beside / wider) * 0.6 + COST[kind] + min(0.3, wide * 0.4);
      if (score >= least) continue;
      b.copy(beside ? to : direction); // of something as large as the sun other places are seen than its middle
      if (hidden(from, thing, far)) continue;
      least = score;
      best = { kind, thing, name: nameOf(kind, thing), position, radius, born: thing.born };
    }
    return best;
  }
  return { find, isBeyondIce };
}
