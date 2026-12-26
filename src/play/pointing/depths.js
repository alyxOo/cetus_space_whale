// Pointing at a place on a world: on its ground, in its sea or in the clouds of a giant. And at a place in the sea, for whoever is in there already.
import { max, min, sqrt, v3 } from '../../core/math.js';

const CLOSE = 2.4; // radii from its middle. From there on the ground is looked at closely, before that a world is a ball
/**
 * The way down. deep: that share of the way to the floor of a sea, or of the clouds of a giant. high: it comes down from so many radii. last: so many units ahead for
 * each one down, and it goes straight to the place, also when that is not beyond the horizon. keeps: once it does, until it is so many times as far away. low: that
 * close to a ground, in units for a humpback, it steers down at least as hard as press says, so that it keeps no air below it. tries: seconds that it does so past
 * the place
 */
const DOWN = { deep: { water: 0.55, gas: 0.35 }, high: 0.08, last: 3, keeps: 1.6, low: 9, press: -0.4, tries: 4 };
/**
 * A place in a sea lies so many units off the floor and the ice, or above the surface, for a humpback. It is looked for in such steps. clouds: that share of the depth
 * of a giant, for farther down they carry everybody up again
 */
const IN_SEA = { off: 16, above: 60, clouds: 0.7, step: 9, steps: 90 };

/** How a ray feels its way to the ground: each step is a share of its height above it, and at least so many units, until it is so close to it */
const RAY = { steps: 240, share: 0.6, least: 1, there: 0.4 };

const a = v3();
const place = v3();

/** @typedef {import('../pointing.js').Goal} Goal */

/** Worlds turn, and a place on one of them or in its sea moves along. The ground of a star may rise and fall as well @param {Goal} goal */
function moveAlong({ thing, position, own }) {
  if (!own) return;
  thing.own.outward(position.copy(own));
  if (thing.kind === 'star') position.setLength(thing.radius + thing.ground(position));
  position.add(thing.position);
}
/** Where exactly somebody has pointed. A place on a far world turns with it, and one in a cloud of gas stays where it is @param {Goal} goal */
export function signOf({ kind, thing, position, radius, close, pin }, out) {
  if (!pin || close) return out.copy(position);
  if (kind !== 'world') return out.copy(position).add(pin);
  return (thing.own ? thing.own.outward(out.copy(pin)) : out.copy(pin)).multiplyScalar(radius).add(position);
}
/** It was meant because it is close by. A world or a landmark as a whole is worth the way from anywhere @param {Goal} goal */
export const isCloseBy = ({ kind, close }) => !!close || !['world', 'sight'].includes(kind);
/** a place belongs to its world from now on @param {any} goal @returns {Goal} */
const fasten = (goal, body) => Object.assign(goal, { thing: body, own: body.own?.inward(v3().subVectors(goal.position, body.position)) });

export function createDepths({ world, flight, ways }) {
  /** the place on the ground of a world in a direction from its middle, or below that, if its sea or its clouds let anybody in */
  function placeAt(body, spot) {
    const position = v3().copy(body.position).addScaledVector(spot, body.radius);
    const depth = !body.isOpen?.(position) ? 0 : body.stuff === 'gas' ? body.deep * DOWN.deep.gas : -body.floor(position) * DOWN.deep.water;
    const deep = max(0, depth); // there is land beside a sea
    return { position: position.addScaledVector(spot, deep ? -deep : (body.exactGround?.(position) ?? 0)), deep };
  }
  /**
   * It is as far down as the place that is so many units away, and close to it. Whoever has come past it may touch the ground wherever that is
   * @param {Goal} goal @param {number} left
   */
  function isDown({ deep, passedAt }, left) {
    const { animal, touch, sunk, brisk } = flight;
    if (left > DOWN.low * 4 * brisk + animal.length && passedAt === undefined) return false;
    return deep ? sunk > deep * 0.8 : touch?.strength > 0.5;
  }
  const isClose = (body, eye) => eye.distanceTo(body.position) < body.radius * CLOSE;
  /** a place on a world, as a direction from its middle, that turns with it @param {any} goal */
  function pinTo(goal, direction) {
    goal.spot = v3().copy(direction).normalize();
    goal.pin = v3().copy(goal.spot);
    goal.thing.own?.inward(goal.pin);
  }
  /** the world is close, and that place is a real one now: on its ground, in its sea or in its clouds */
  function land(goal) {
    const { thing } = goal;
    goal.close = true;
    fasten(Object.assign(goal, placeAt(thing, goal.spot), { radius: 0 }), thing);
  }
  /** units from the eye along a ray to the ground of a close world, or Infinity. Hills stand before the plain behind them, and before the sky */
  function reach(body, eye, ray) {
    if (!isClose(body, eye)) return Infinity;
    const middle = -a.subVectors(eye, body.position).dot(ray); // farther on it leads away from the world
    let far = 0;
    let isOut = false; // an eye that is still in the water looks out of it first
    for (let i = 0; i < RAY.steps; i++) {
      const height = world.exactAltitude(place.copy(eye).addScaledVector(ray, far), body);
      if (height < RAY.there && isOut) return far;
      isOut ||= height > 0;
      if (far > middle && height > body.highest) break;
      far += max(RAY.least, height * RAY.share);
    }
    return Infinity;
  }
  return {
    reach,
    /** Of a world the place under the finger is meant. ray: from the eye @param {Goal} goal */
    narrow(goal, eye, ray) {
      const { thing, position, radius } = goal;
      const seen = reach(thing, eye, ray);
      a.subVectors(eye, position);
      const along = a.dot(ray);
      const ball = max(0, -along - sqrt(max(0, radius * radius - a.lengthSq() + along * along))); // or the closest place, if it leads right past it
      pinTo(goal, a.addScaledVector(ray, seen < Infinity ? seen : ball));
      if (isClose(thing, eye)) land(goal);
    },
    /** a goal in every frame: it turns with its world, and as soon as that is close it is a real place there @param {Goal} goal */
    follow(goal) {
      const { kind, thing, pin, close, position } = goal;
      if (close || kind !== 'world' || !pin) return moveAlong(goal);
      signOf(goal, goal.spot).sub(position).normalize();
      if (isClose(thing, flight.animal.position)) land(goal);
    },
    /** a place in the sea that it swims in: right before the floor or the ice, or a little above the surface @returns {Goal} */
    spotInSea(direction, eye, body) {
      const { brisk, sunk, animal } = flight;
      const position = v3().copy(eye);
      const step = IN_SEA.step * brisk;
      const bottom = max(IN_SEA.clouds * body.deep, sunk + IN_SEA.off * brisk); // unless it is farther down in the clouds already
      const below = () => (body.stuff === 'gas' ? bottom - world.sunk(position, body) : world.clearance(position, body));
      const above = () => world.headroom(position, body);
      const isIn = () => world.sunk(position, body) > -IN_SEA.above * brisk && below() > 0 && above() > 0;
      if (!isIn()) position.copy(animal.position); // the eye may still be on the other side of the ice
      for (let i = 0; i < IN_SEA.steps && isIn(); i++) position.addScaledVector(direction, step);
      if (world.sunk(position, body) === -Infinity) position.addScaledVector(direction, -step); // that was right through the ice
      const off = min(IN_SEA.off * brisk, (below() + above()) / 2);
      const lifts = max(0, off - below()) - max(0, off - above());
      position.addScaledVector(a.subVectors(position, body.position).normalize(), lifts);
      return fasten({ kind: 'spot', name: '', position, radius: IN_SEA.off * 1.2 * brisk }, body);
    },
    /**
     * The stick that leads down to a place, on the ground or in the sea. From afar it stays as high as it is and follows the ground, then it goes straight there.
     * Null when it is there, but as long as the finger is held it goes on @param {Goal} goal
     */
    goDown(goal, isHeld) {
      const { thing, position, deep, age } = goal;
      const { animal, near, altitude, brisk } = flight;
      a.subVectors(position, animal.position);
      const left = a.length();
      if (!isHeld && isDown(goal, left)) return null;
      const isAhead = a.dot(animal.forward) > 0;
      goal.wasAhead ||= isAhead;
      if (left < animal.length || (goal.wasAhead && !isAhead && left < thing.radius * 0.8)) {
        // it has come by. On a ground only the last bit is missing
        goal.passedAt ??= age;
        const isOver = deep || altitude > DOWN.low * 4 * brisk || age - goal.passedAt > DOWN.tries;
        return isOver ? null : { x: 0, y: DOWN.press };
      }
      const height = thing.radius * DOWN.high + 22;
      if (near !== thing || altitude > thing.radius * 0.5 + height) return { ...ways.head(position, thing), fast: left > 700 };
      const least = max((altitude + deep) * DOWN.last + 40 * brisk, sqrt(2 * thing.radius * max(0, altitude)));
      goal.isStraight = left < least * (goal.isStraight ? DOWN.keeps : 1);
      if (!goal.isStraight) return ways.along(thing, min(height, altitude), position);
      const stick = flight.toward(a.normalize());
      // before a beach there is water below it, and nothing to press against
      return deep || world.clearance(animal.position, thing) > DOWN.low * brisk ? stick : { ...stick, y: min(stick.y, DOWN.press) };
    },
  };
}
