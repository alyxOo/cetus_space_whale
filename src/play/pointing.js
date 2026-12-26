// Pointing at the picture with a finger or a click: the animal swims to the place that is meant. Thumbs are wide and animals are small, so it catches on
// to what is worth the way: animals, food, gates, landmarks and worlds. The small thing in front wins over the large one behind it.
import { abs, hypot, max, min, v3 } from '../core/math.js';
import { createDepths, signOf } from './pointing/depths.js';
import { createFinder, isHollow } from './pointing/finder.js';
import { createLoopAims } from './pointing/loops.js';

const CATCH = { finger: 60, mouse: 26 }; // pixels around the point in which it catches on to something
// Where a click into the open sky leads to: so many units away, or as a share of the free space around if that is more, because out there everybody is fast
// and would circle round a place nearby for ever. radius: how close is close enough, as a share of the way
const SKY = { far: 900, room: 1.2, radius: 0.05 };
const INSIDE = 0.9; // a place in a landmark lies so many radii from its middle at most
const THERE = { cloud: 0.12, sun: 0.04 }; // radii of what one swims into. So close to the place that was meant it has arrived there

const ray = v3();
const a = v3();
const b = v3();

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
 * @property {import('three').Vector3} [pin]  where exactly somebody has pointed, and where the sign stands, see signOf() in pointing/depths.js. A world: the direction
 *   from its middle to that place, in the space of the world, which turns. Everything else: the way from its middle. What was picked by its name has none, and all
 *   of it is meant
 * @property {import('three').Vector3} [spot]  a world: the same direction as it is right now
 * @property {boolean} [close]  a world: it is so close that this place is a real one on its ground, in its sea or in its clouds
 * @property {import('three').Vector3} [own]  a place on a close world or in its sea: the way there from its middle, in the space of that world, which turns
 * @property {boolean} [wasAhead]  a world: that place has been ahead of it. Whoever still has to turn round to it has not come by
 * @property {number} [deep]  a close world: so many units below the surface of its sea or of its clouds. 0: on the ground
 * @property {boolean} [isStraight]  a close world: it goes straight down to that place by now
 * @property {number} [passedAt]  a close world: the age at which it had come by
 */

/** a place in the open sky, but not beyond its end @returns {Goal} */
function spotAlong(direction, eye, { room, limits }) {
  const far = max(SKY.far, room * SKY.room);
  const position = limits.hold(v3().copy(eye).addScaledVector(direction, far));
  return { kind: 'spot', thing: {}, name: '', position, radius: far * SKY.radius };
}

/** view: { eye, ray(x, y, out), pixel (its angle) }, see play/camera.js */
export function createPointing({ world, swarms, gates, phenomena, life, flight, ways, view }) {
  const depths = createDepths({ world, flight, ways });
  const loops = createLoopAims({ flight, ways, eye: view.eye });
  const { find, isBeyondIce } = createFinder({ world, swarms, gates, loops, phenomena, life, flight, view, reach: depths.reach });
  /** @type {Goal | null} */
  let goal = null; // what it swims to
  let free = null; // a direction in space, when a finger found nothing to catch
  let isHeld = false; // the finger is still there, so nothing is over yet

  /** The exact place that somebody has pointed at. Of small things all of it is meant, and of a landmark the place where the ray comes closest to its middle */
  function pinDown(found) {
    const { kind, position, radius } = found;
    if (kind === 'world') return depths.narrow(found, view.eye, ray);
    const pin = (found.pin = v3());
    if (kind !== 'sight') return;
    const along = max(0, a.subVectors(position, view.eye).dot(ray));
    pin
      .copy(ray)
      .multiplyScalar(along)
      .sub(a)
      .clampLength(0, radius * INSIDE);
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
    sight(place) {
      const { position, radius, thing, pin } = place;
      const isIn = isHollow(thing) && pin; // in there every place is as good as its middle
      const target = isIn ? signOf(place, b) : position;
      const left = target.distanceTo(flight.animal.position);
      const there = !isIn ? 0.4 : thing.gas ? THERE.cloud : THERE.sun;
      return left < radius * there ? null : { ...ways.approach(target), fast: left > radius * (isIn ? 0.3 : 1) + 500 };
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
      goal = find(view.eye, ray, CATCH.finger * view.pixel, { held: goal?.thing });
      if (goal) pinDown(goal);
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
      return find(view.eye, ray, CATCH.mouse * view.pixel, { held: goal?.thing });
    },
    /** somebody has clicked here. It swims to what lies there, even if that is only a place in the open sky */
    mark(x, y) {
      free = null;
      goal = pointing.look(x, y);
      if (goal) pinDown(goal);
      goal ??= flight.sea ? depths.spotInSea(ray, view.eye, flight.sea) : spotAlong(ray, view.eye, flight);
      goal.age = 0;
      return goal;
    },
    /** what lies straight ahead of the animal, for the autopilot to go on with */
    ahead() {
      if (goal && ['world', 'sight', 'animal'].includes(goal.kind)) return goal.thing;
      return find(flight.animal.position, flight.animal.forward, 0.16, { kinds: ['world', 'sight'] })?.thing ?? null;
    },
    /** in every frame, for whoever holds a goal: it moves along with its world, and becomes a real place as soon as that is close */
    follow: depths.follow,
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
        depths.follow(goal);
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
