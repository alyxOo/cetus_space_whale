// Pointing at the picture with a finger or a click: the animal swims to the place that is meant. Thumbs are wide and animals are small, so it catches on
// to what is worth the way: animals, food, gates, landmarks and worlds. The small thing in front wins over the large one behind it.
import { abs, acos, asin, clamp, hypot, max, min, v3 } from '../core/math.js';
import { SPECIES } from '../data/species.js';
import { texts } from '../data/texts.js';
import { createDepths, moveAlong } from './pointing/depths.js';
import { createLoopAims } from './pointing/loops.js';

const CATCH = { finger: 60, mouse: 26 }; // pixels around the point in which it catches on to something
const GRIP = 1.5; // what it has caught already holds this much longer
// Where a click into the open sky leads to: so many units away, or as a share of the free space around if that is more, because out there everybody is fast
// and would circle round a place nearby for ever. radius: how close is close enough, as a share of the way
const SKY = { far: 900, room: 1.2, radius: 0.05 };
const COST = { animal: 0, food: 0.04, gate: 0.08, loop: 0.1, sight: 0.14, world: 0.18 }; // who wins when several are close
const SEEN = { animal: 1500, food: 1100, gate: 2600 }; // units. Beyond this they are too small to mean them

const ray = v3();
const to = v3();
const a = v3();
const b = v3();

/** a nebula that the eye is in. Nobody can point at it, and a click in there means a place */
const isAround = ({ gas, position, radius }, eye) => !!gas && position.distanceTo(eye) < radius;

/** worlds and landmarks have a name of their own */
const NAMES = {
  animal: ({ species }) => SPECIES[species].name,
  food: ({ food }) => texts.food[food.kind],
  gate: () => texts.hud.gate,
  loop: () => texts.hud.loop,
};
const nameOf = (kind, thing) => NAMES[kind]?.(thing) ?? thing.name;

/**
 * What somebody has pointed at.
 * @typedef {object} Goal
 * @property {'animal' | 'food' | 'gate' | 'loop' | 'sight' | 'world' | 'spot'} kind  loop: one of fire, on a star. spot: a place in the open sky
 * @property {any} thing  the animal, the swarm, the gate, the loop, the landmark or the world itself
 * @property {string} name
 * @property {import('three').Vector3} position  of an animal or a swarm it moves along
 * @property {number} radius
 * @property {number} [born]  a swarm: which of its lives is meant, because the same one is used again elsewhere
 * @property {number} [age]  seconds since it was picked
 * @property {boolean} [close]  a world: not the whole of it is meant, but the ground right there
 * @property {import('three').Vector3} [spot]  a world: from its middle to the ground that was meant
 * @property {import('three').Vector3} [own]  a place on a close world or in its sea: the way there from its middle, in the space of that world, which turns
 * @property {boolean} [wasAhead]  a world: that place has been ahead of it. Whoever still has to turn round to it has not come by
 * @property {number} [deep]  a close world: so many units below the surface of its sea or of its clouds. 0: on the ground
 * @property {boolean} [isStraight]  a close world: it goes straight down to that place by now
 * @property {number} [passedAt]  a close world: the age at which it had come by
 */

/** a place in the open sky, but not beyond its end @returns {Goal} */
function spotAlong(direction, eye, { room, edge }) {
  const far = max(SKY.far, room * SKY.room);
  const position = v3().copy(eye).addScaledVector(direction, far).clampLength(0, edge);
  return { kind: 'spot', thing: {}, name: '', position, radius: far * SKY.radius };
}

/** Is a world in between? from, thing: the eye and what it looks at, far: so many units away in the direction b */
function isHidden(bodies, from, thing, far) {
  for (const body of bodies) {
    if (body === thing) continue;
    a.subVectors(body.position, from);
    const along = a.dot(b);
    if (along < 0 || along > far) continue;
    if (a.addScaledVector(b, -along).length() < body.radius * 0.97) return true;
  }
  return false;
}

/** view: { eye, ray(x, y, out), pixel (its angle) }, see play/camera.js */
export function createPointing({ world, swarms, gates, phenomena, life, flight, ways, view }) {
  const depths = createDepths({ world, flight, ways });
  const loops = createLoopAims({ flight, ways, eye: view.eye });
  /** @type {Goal | null} */
  let goal = null; // what it swims to
  let free = null; // a direction in space, when a finger found nothing to catch
  let isHeld = false; // the finger is still there, so nothing is over yet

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

  /** the best thing in a direction, or null. reach: how far beside it still counts, in radians */
  function find(from, direction, reach, kinds = null) {
    let best = null;
    let least = Infinity;
    for (const [kind, thing, radius] of around()) {
      if (kinds && !kinds.includes(kind)) continue;
      const position = placeOf(kind, thing);
      const far = to.subVectors(position, from).length();
      if (far > (SEEN[kind] ?? Infinity) || far < 1 || (kind in SEEN && isBeyondIce(position))) continue;
      to.divideScalar(far);
      const wide = asin(min(1, radius / far));
      const isHill = kind === 'world' && depths.reach(thing, from, direction) < Infinity; // it stands higher than the ball that a world is from afar
      const beside = isHill ? 0 : max(0, acos(clamp(to.dot(direction), -1, 1)) - wide);
      const held = thing === goal?.thing ? GRIP : 1;
      if (beside > reach * held) continue;
      const score = (beside / (reach * held)) * 0.6 + COST[kind] + min(0.3, wide * 0.4);
      if (score >= least) continue;
      b.copy(to);
      if (isHidden(world.bodies, from, thing, far)) continue;
      least = score;
      best = { kind, thing, name: nameOf(kind, thing), position, radius, born: thing.born };
    }
    return best;
  }

  /** Each gives the stick that leads there, or null when it has arrived @type {Record<string, (goal: any) => object | null>} */
  const steer = {
    world(place) {
      const { thing, spot, close } = place;
      if (close) return depths.goDown(place, isHeld);
      const { animal, near, altitude } = flight;
      const height = thing.radius * (thing.kind === 'star' ? 0.15 : 0.08) + 22;
      a.copy(thing.position).addScaledVector(spot, thing.radius + height);
      const left = a.distanceTo(animal.position);
      if (near !== thing || altitude > thing.radius * 0.5 + height) return { ...ways.head(a, thing), fast: left > 700 };
      // from here on it follows the ground, until the place lies behind it
      const isAhead = b.subVectors(a, animal.position).dot(animal.forward) > 0;
      place.wasAhead ||= isAhead;
      const passed = place.wasAhead && !isAhead && left < thing.radius * 0.8;
      return passed || left < 70 ? null : ways.along(thing, height, a);
    },
    sight({ position, radius }) {
      const left = position.distanceTo(flight.animal.position);
      return left < radius * 0.4 ? null : { ...ways.approach(position), fast: left > radius + 500 };
    },
    food({ thing, position, radius, born }) {
      const { animal } = flight;
      // a gulp takes most of a swarm at once. Those who hunt one by one stay until little is left
      const isOver = ['snap', 'suction'].includes(animal.spec.feeding)
        ? thing.left < 16
        : thing.left < 6 || position.distanceTo(animal.position) < radius * 0.35;
      return isOver || thing.born !== born ? null : ways.into(thing);
    },
    gate({ thing, position, radius }) {
      // through the middle. Whoever comes from the side swims round to the front first
      a.subVectors(flight.animal.position, position);
      const along = a.dot(thing.direction);
      const aside = a.addScaledVector(thing.direction, -along).length();
      const left = hypot(along, aside);
      if (left < radius * 1.2) return null;
      b.copy(position);
      if (aside > abs(along) * 0.8) b.addScaledVector(thing.direction, (along < 0 ? -1 : 1) * min(aside, radius * 9));
      return ways.paced(ways.approach(b), b);
    },
    spot({ position, radius }) {
      if (position.distanceTo(flight.animal.position) < radius || isBeyondIce(position)) return null;
      return ways.paced(ways.approach(position), position);
    },
    animal: ({ thing }) => ways.beside(thing).stick,
    loop: loops.goThrough,
  };

  const pointing = {
    /** what it swims to at the moment, or null */
    get goal() {
      return goal;
    },
    /** is there still a way to go? */
    get busy() {
      return !!(goal || free);
    },
    /** the finger is here, x and y from 0 to 1. Once per frame while it touches. Tells whether it caught something new */
    at(x, y) {
      isHeld = true;
      view.ray(x, y, ray);
      const before = goal;
      goal = find(view.eye, ray, CATCH.finger * view.pixel);
      if (goal?.kind === 'world') depths.narrow(goal, view.eye, ray);
      const isSame = !!goal && goal.thing === before?.thing;
      if (goal) {
        const { age, isStraight, wasAhead } = isSame ? before : { age: 0 };
        Object.assign(goal, { age, isStraight, wasAhead });
      }
      free = goal ? null : (free ?? v3()).copy(ray);
      return !!goal && !isSame;
    },
    /** what a mouse would catch here, or null. Nothing sets out for it */
    look(x, y) {
      view.ray(x, y, ray);
      return find(view.eye, ray, CATCH.mouse * view.pixel);
    },
    /** somebody has clicked here. It swims to what lies there, even if that is only a place in the open sky */
    mark(x, y) {
      free = null;
      goal = pointing.look(x, y);
      if (goal?.kind === 'world') depths.narrow(goal, view.eye, ray);
      goal ??= flight.sea ? depths.spotInSea(ray, view.eye, flight.sea) : spotAlong(ray, view.eye, flight);
      goal.age = 0;
      return goal;
    },
    /** what lies straight ahead of the animal, for the autopilot to go on with */
    ahead() {
      if (goal && ['world', 'sight', 'animal'].includes(goal.kind)) return goal.thing;
      return find(flight.animal.position, flight.animal.forward, 0.16, ['world', 'sight'])?.thing ?? null;
    },
    /** goes for something that was marked before */
    take(marked) {
      free = null;
      goal = { ...marked, age: 0 };
    },
    /** the stick that leads there. In the middle when it has arrived */
    step(dt) {
      let stick = null;
      if (goal) {
        goal.age += dt;
        moveAlong(goal);
        stick = goal.thing.gone ? null : steer[goal.kind](goal);
      } else if (free) {
        stick = flight.toward(free);
        if (hypot(stick.x, stick.y) < 0.06) stick = null;
      }
      if (!stick) goal = free = null;
      isHeld = false;
      return stick ?? { x: 0, y: 0 };
    },
    stop() {
      goal = free = null;
    },
  };
  return pointing;
}
