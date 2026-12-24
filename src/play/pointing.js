// A finger on the picture: the animal swims to the place it points at. Thumbs are wide and animals are small, so the finger catches on to what is worth
// the way: animals, food, gates, landmarks and worlds. The small thing in front wins over the large one behind it.
import { abs, acos, asin, clamp, hypot, max, min, sqrt, v3 } from '../core/math.js';
import { SPECIES } from '../data/species.js';
import { texts } from '../data/texts.js';

const CATCH = 60; // pixels around the finger in which it catches on to something
const GRIP = 1.5; // what it has caught already holds this much longer
const COST = { animal: 0, food: 0.04, gate: 0.08, sight: 0.14, world: 0.18 }; // who wins when several are close
const SEEN = { animal: 1500, food: 1100, gate: 2600 }; // units. Beyond this they are too small to mean them

const ray = v3();
const to = v3();
const a = v3();
const b = v3();

/** view: { eye, ray(x, y, out), pixel (its angle) }, see play/camera.js. foodName(): what the swarms are called for this species */
export function createPointing({ world, krill, gates, phenomena, life, flight, ways, view, foodName }) {
  let goal = null; // { kind, thing, name, position, radius, age }: what it swims to
  let free = null; // a direction in space, when there was nothing to catch

  /** everything the finger could mean, as [kind, thing, radius] */
  function* around() {
    for (const group of life.groups)
      if (group.near) for (const { body } of group.members) if (!body.ghost) yield ['animal', body, body.length * 0.45];
    for (const swarm of krill.swarms) if (swarm.left > 12) yield ['food', swarm, swarm.radius];
    for (const gate of gates.list) yield ['gate', gate, gate.radius];
    for (const sight of phenomena.list) yield ['sight', sight, sight.radius];
    for (const body of world.bodies) yield ['world', body, body.radius];
  }
  const placeOf = (kind, thing) => (kind === 'food' ? thing.center : thing.position);
  const nameOf = (kind, thing) =>
    ({ animal: () => SPECIES[thing.species].name, food: foodName, gate: () => texts.hud.gate })[kind]?.() ?? thing.name;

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

  /** the best thing in a direction, or null. reach: how far beside it still counts, in radians */
  function find(from, direction, reach, kinds = null) {
    let best = null;
    let least = Infinity;
    for (const [kind, thing, radius] of around()) {
      if (kinds && !kinds.includes(kind)) continue;
      const position = placeOf(kind, thing);
      const far = to.subVectors(position, from).length();
      if (far > (SEEN[kind] ?? Infinity) || far < 1) continue;
      to.divideScalar(far);
      const wide = asin(min(1, radius / far));
      const beside = max(0, acos(clamp(to.dot(direction), -1, 1)) - wide);
      const held = thing === goal?.thing ? GRIP : 1;
      if (beside > reach * held) continue;
      const score = (beside / (reach * held)) * 0.6 + COST[kind] + min(0.3, wide * 0.4);
      if (score >= least) continue;
      b.copy(to);
      if (hidden(from, thing, far)) continue;
      least = score;
      best = { kind, thing, name: nameOf(kind, thing), position, radius };
    }
    return best;
  }

  /** the ground of a close world is a place of its own: the one under the finger. A far world is meant as a whole */
  function narrow(place) {
    const { position, radius } = place;
    a.subVectors(view.eye, position);
    place.close = a.length() < radius * 2.4;
    const along = a.dot(ray);
    const inside = along * along - a.lengthSq() + radius * radius;
    place.spot = a
      .clone()
      .addScaledVector(ray, -along - (inside > 0 ? sqrt(inside) : 0))
      .normalize();
    if (place.close) Object.assign(place, { position: v3().copy(position).addScaledVector(place.spot, radius), radius: 0 });
  }

  // each gives the stick that leads there, or null when it has arrived
  const steer = {
    world({ thing, spot, close, age }) {
      const { animal, near, altitude } = flight;
      const height = thing.radius * (thing.kind === 'star' ? 0.15 : close ? 0.025 : 0.08) + 22;
      a.copy(thing.position).addScaledVector(spot, thing.radius + height);
      const left = a.distanceTo(animal.position);
      if (near !== thing || altitude > thing.radius * 0.5 + height) return { ...ways.head(a, thing), fast: left > 700 };
      // from here on it follows the ground, until the place lies behind it
      const passed = age > 1 && left < thing.radius * 0.8 && b.subVectors(a, animal.position).dot(animal.forward) < 0;
      return passed || left < 70 ? null : ways.along(thing, height, a);
    },
    sight({ position, radius }) {
      const left = position.distanceTo(flight.animal.position);
      return left < radius * 0.4 ? null : { ...ways.approach(position), fast: left > radius + 500 };
    },
    food({ thing, position, radius }) {
      const { animal } = flight;
      // a gulp takes most of a swarm at once. Those who hunt one by one stay until little is left
      const isOver = ['snap', 'suction'].includes(animal.spec.feeding)
        ? thing.left < 16
        : thing.left < 6 || position.distanceTo(animal.position) < radius * 0.35;
      return isOver ? null : ways.into(thing);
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
    animal: ({ thing }) => ways.beside(thing).stick,
  };

  const pointing = {
    /** what it swims to at the moment: { kind, thing, name, position, radius }, or null */
    get goal() {
      return goal;
    },
    /** is there still a way to go? */
    get busy() {
      return !!(goal || free);
    },
    /** the finger is here, x and y from 0 to 1. Once per frame while it touches. Tells whether it caught something new */
    at(x, y) {
      view.ray(x, y, ray);
      const { thing: before, age } = goal ?? {};
      goal = find(view.eye, ray, CATCH * view.pixel);
      if (goal?.kind === 'world') narrow(goal);
      if (goal) goal.age = before === goal.thing ? age : 0;
      free = goal ? null : (free ?? v3()).copy(ray);
      return !!goal && goal.thing !== before;
    },
    /** what lies straight ahead of the animal, for the autopilot to go on with */
    ahead() {
      if (goal && ['world', 'sight', 'animal'].includes(goal.kind)) return goal.thing;
      return find(flight.animal.position, flight.animal.forward, 0.16, ['world', 'sight'])?.thing ?? null;
    },
    /** the stick that leads there. In the middle when it has arrived */
    step(dt) {
      let stick = null;
      if (goal) goal.age += dt;
      if (goal) stick = goal.thing.gone ? null : steer[goal.kind](goal);
      else if (free) {
        stick = flight.toward(free);
        if (hypot(stick.x, stick.y) < 0.06) stick = null;
      }
      if (!stick) goal = free = null;
      return stick ?? { x: 0, y: 0 };
    },
    stop() {
      goal = free = null;
    },
  };
  return pointing;
}
