// What is solid: an animal comes down to the ground of a world until its belly lies on it, slides along and gets up again at any time. And it butts rocks aside.
import { FLIGHT } from '../../config.js';
import { abs, clamp, cos, damp, exp, hypot, max, min, smoothstep, v3 } from '../../core/math.js';
import { createCeiling } from './ceiling.js';
import { bendNose } from './facing.js';
import { createUnderside } from './underside.js';

/**
 * Whoever swims along low without wanting more keeps a little air. The wish to get down lets go of it. down, up: how far the stick has to be pushed for that.
 * steep: whoever comes down as steeply as this wants it as well. stays: seconds it lies there after the stick was let go. The others are rates per second
 */
const WISH = { down: -0.3, up: 0.15, steep: -0.38, comes: 3.4, goes: 5, stays: 1.7, fades: 0.75 };
const KEEPS = { aside: 0.6, ends: 0.35 }; // the share of the air that there is below its fins and flanks, and how much less of it at the nose and at the tail
/** how deep a body lies in what gives way, in units for a humpback. Everything else is hard */
const SOFT = { sand: 0.2, snow: 0.28, dust: 0.18, ash: 0.18, leaves: 0.24, earth: 0.07, salt: 0.05, fire: 0.24 };
const HARD = -0.12; // so far off the hard ground, for the pose is one picture old
const FIN = { soft: 3, hard: 2 }; // a fin lies so many times as deep in the one, and keeps so many times as far off the other
const SLACK = 0.055; // lengths. Half as far stand the places apart that are asked for, and whoever is not level with the ground may be lower in between
/** how strongly each ground holds back whoever lies on it with its whole weight, as a rate per second */
const HOLDS = {
  ...{ sand: 0.62, dust: 0.5, ash: 0.55, earth: 0.7, leaves: 0.5, salt: 0.42 },
  ...{ snow: 0.3, metal: 0.24, crystal: 0.3, ice: 0.1, water: 0.25, gas: 0.2, fire: 0.3 },
};
const CLOSE = 0.3; // units for a humpback between its skin and the ground, and it touches
const FREE = 0.5; // seconds without a touch until the next one is worth a word
const SETTLES = { within: 4, fast: 9 }; // units and units a second: whoever wants to lie down comes down the last bit by itself
const BENDS = { near: 2.4, down: 7, along: 6 }; // how quickly the ground turns the nose, per second: close to it, once it is touched, and to lie along it
const RAMS = 34; // units a second straight down for a humpback. Whoever comes down on ice like that wants to get through it, and its nose does not turn away
const CLIMBS = 0.1; // how far the nose points up from the ground then, for whoever does not want to stay
const FEELS = { on: 11, off: 6, rub: 3 }; // how quickly a touch is felt and forgotten, per second
const LANDING = { free: 7, costs: 0.0065, most: 0.4, takes: 7 }; // units a second straight down that cost nothing, what every one more costs of the speed, and
// how quickly it does, per second
const BREATHES = [30, 220]; // units. The ground of Mira rises and falls, and takes along whoever is close to it: up to the first fully, beyond the second no more
const SLIPS = 7; // units a second to the side for a slope of 1. Whoever lies askew on a bank slides off it

/** From its nose and its fins it also looks ahead: a wall lifts it before it is there and not all at once */
const AHEAD = { least: 8, most: 14, seconds: 0.42, late: 1.2 }; // so many places on each of these lines, and as far as it gets in that time. What it does not
// reach within the last of these seconds is not in its way: whoever goes straight down a hole is not lifted out of it by its walls
const GRAIN = 0.0015; // radii from one to the next, about as far as the pixels of the sharp ground stand apart, so that no small island slips through
const PEBBLE = 2.5; // but at least so many units for a humpback. On a small moon a large animal does not care for every bump right before its fins
const STEEP = { from: 0.5, full: 1, over: 2.4 }; // units up for each unit ahead. Gentle slopes do not lift it, what is as steep as the second does so in time, and
// it passes over that with so many units to spare, for a humpback
const LIFTS = 20; // how quickly the lift follows, per second
const SOON = 0.03; // seconds. Nothing has to be reached any sooner

const out = v3(); // away from the middle of a world, or toward a rock
const down = v3();
const along = v3();
const side = v3();
const place = v3();

/** the air below whoever swims along low, in units */
const airOver = (body, { animal, brisk }) =>
  max(body.radius * FLIGHT.minAltitude * clamp(brisk, 0.5, 1), animal.girth * 1.6 + 2.5 * animal.spec.view) - animal.girth * 1.2;

/** Over a hole in the ice nobody keeps any air, or its rim would throw up whoever comes out of it. 0 over a hole, 1 a length away from it */
const awayFromHoles = ({ position, length }, { ice, position: middle }) =>
  ice ? smoothstep(0, length, -ice.openAt(along.subVectors(position, middle))) : 1;

const isRamming = ({ animal, near, speed, brisk }) => near.ice && near.wake >= 1 && -animal.forward.dot(out) * speed > RAMS * brisk;

/**
 * What one touches at a place on the ground. The sea and the clouds of a world that sleeps are frozen hard, and ash lies on a star that does. In a hole in the ice
 * there is water, and the floor of every sea is sand
 * @param {any} body @param {import('three').Vector3} p
 * @returns {import('../../world/surfaces.js').Stuff}
 */
function stuffAt(body, p) {
  const { stuff = 'dust', deep, ice, wake } = body;
  if (stuff === 'gas') return wake < 1 ? 'snow' : 'gas';
  if (stuff === 'fire') return wake < 1 ? 'ash' : 'fire';
  if (!deep) return stuff;
  const floor = body.exactFloor(p);
  if (p.distanceTo(body.position) - body.radius < floor * 0.5) return 'sand';
  if (ice) return ice.openAt(along.subVectors(p, body.position)) > 0 ? 'water' : stuff;
  return floor >= 0 ? stuff : wake < 1 ? 'ice' : 'water';
}

/** How much it wants to get down, 0 to 1. The stick says so, or how steeply it comes. While it rolls about down there it stays */
function createWish() {
  let wish = 0;
  let stays = 0; // seconds until it fades
  return ({ animal, touch }, { y }, dt) => {
    const isTouching = touch.strength > 0.1;
    if (y > WISH.up) {
      stays = 0;
      wish = damp(wish, 0, WISH.goes, dt);
    } else if (y < WISH.down || animal.forward.dot(out) < WISH.steep) {
      stays = WISH.stays;
      wish = min(1, wish + dt * WISH.comes);
    } else {
      stays = isTouching && abs(animal.turnedSpeed ?? 0) > 0.3 ? max(stays, 0.6) : stays - dt;
      if (stays < 0 || !isTouching) wish = max(0, wish - dt * WISH.fades);
    }
    return wish;
  };
}

/** roomAt(p, body): units between a place and what stops it there */
function createSlope(roomAt) {
  /** how far the ground climbs along a way through the middle of the body, units up for each unit */
  function slopeAlong({ animal, near }, way, far) {
    const ahead = roomAt(place.copy(animal.position).addScaledVector(way, far), near);
    const behind = roomAt(place.addScaledVector(way, -2 * far), near);
    return clamp((behind - ahead) / (2 * far), -1.5, 1.5);
  }
  /** How the ground lies under the body: writes the way away from it to touch.up and tells how far it climbs ahead, or null, if there is nothing to lie on. One
   * end of it may hang over a hole and the other one over the ice beside it, and that is no slope */
  return (flight) => {
    const { animal, touch, near } = flight;
    touch.up.copy(out);
    if (near.ice && roomAt(animal.position, near) > animal.length) return null; // the banks of a river do turn the nose
    along.copy(animal.forward).addScaledVector(out, -animal.forward.dot(out)).normalize();
    side.crossVectors(along, out);
    const climbs = slopeAlong(flight, along, animal.length * 0.36);
    const leans = slopeAlong(flight, side, max(animal.girth, animal.length * 0.2));
    touch.up.addScaledVector(along, -climbs).addScaledVector(side, -leans).normalize();
    return climbs;
  };
}

/** on: see createFlight(). It hears touch(touch) and bump(rock, direction) */
export function createContact({ world, rocks, on }) {
  const underside = createUnderside();
  const ceiling = createCeiling({ world, on });
  const feelWish = createWish();
  let wish = 0; // 0: it keeps a little air, 1: it wants to touch
  let free = FREE; // seconds since the last touch
  let stun = 0; // the share of its speed that a landing still costs
  /** how the ground holds it at the moment, in units. air: it keeps so much, soft: so deep it sinks in */
  const hold = { air: 0, soft: 0 };
  /** room: until it is as low as it can get, skin: from its skin to the ground */
  const left = { room: Infinity, skin: Infinity };

  /** units between a place and what stops it there */
  const roomAt = (p, body) => world.exactRoom(p, body);
  const feelSlope = createSlope(roomAt);

  /** measures what is left under the body, below 0 it has to rise, and finds the place where it touches. climbs: how steep the ground is there */
  function measure({ animal, near, touch }, climbs) {
    const { feet, count } = underside.of(animal, down);
    const slack = abs(animal.forward.dot(out) - climbs / hypot(1, climbs)) * animal.length * SLACK;
    let weights = 0;
    left.room = left.skin = Infinity;
    side.set(0, 0, 0);
    for (let i = 0; i < count; i++) {
      const { at, along: far, kind } = feet[i];
      const skin =
        roomAt(place.copy(animal.position).add(at), near) +
        (kind === 'fin' ? hold.soft * FIN[hold.soft > 0 ? 'soft' : 'hard'] : hold.soft - slack);
      left.room = min(left.room, skin - hold.air * (kind === 'belly' ? 1 - KEEPS.ends * abs(far) : KEEPS.aside));
      left.skin = min(left.skin, skin);
      if (kind !== 'belly') continue;
      // the place under all that is close to the ground, so that it does not jump from the nose to the tail
      const weight = exp(-max(0, skin) / (0.4 * animal.spec.view)) + 1e-6;
      side.addScaledVector(at, weight);
      weights += weight;
    }
    touch.place.copy(animal.position).addScaledVector(side, 1 / weights);
  }

  /** how fast the ground has to lift it to get it over what lies ahead, in units a second, on top of what it climbs or sinks by itself */
  function liftAhead({ animal, near, speed }) {
    if (near.ice && near.isOpen(animal.position) && world.altitude(animal.position, near) < 0) return 0; // the walls of a hole lead it down, see ceiling.js
    const { feet, count } = underside.of(animal, down);
    const climb = animal.forward.dot(out);
    along.copy(animal.forward).addScaledVector(out, -climb);
    const fast = max(1, along.length() * speed); // over the ground
    along.normalize();
    const spare = STEEP.over * animal.spec.view;
    const grain = max(near.radius * GRAIN, PEBBLE * animal.spec.view);
    const places = clamp((fast * AHEAD.seconds) / grain, AHEAD.least, AHEAD.most);
    let hangs = 0; // so far below the way of its nose hangs its belly, which has to get over it as well
    for (let i = 1; i < count; i++) {
      side.subVectors(feet[0].at, feet[i].at);
      if (feet[i].kind === 'belly') hangs = max(hangs, side.dot(out) - side.dot(animal.forward) * climb);
    }
    let rise = 0;
    for (let i = 0; i < count; i++) {
      if (!feet[i].leads) continue;
      // what lies in the sand a little is no wall. On a small moon it looks so close ahead that it would take it for one
      const needs = hold.air * KEEPS.aside - max(0, hold.soft) * (feet[i].kind === 'fin' ? FIN.soft : 1);
      for (let k = 0; k < places; k++) {
        const far = grain * (k + 0.5);
        if (far > fast * AHEAD.late) break;
        const lacks = needs + (i ? 0 : hangs) - roomAt(place.copy(animal.position).add(feet[i].at).addScaledVector(along, far), near);
        const steep = smoothstep(STEEP.from, STEEP.full, lacks / far);
        if (steep > 0) rise = max(rise, ((lacks + spare) * steep) / max(SOON, far / fast));
      }
    }
    return rise > 0 ? max(0, rise - climb * speed) : 0;
  }

  /** Writes down what is felt of the ground, and gives word that it was touched */
  function feel(flight, dt, isOn) {
    const { touch, animal, near, brisk } = flight;
    const rolls = clamp(0.5 - 0.5 * cos(animal.turned) + abs(animal.turnedSpeed ?? 0) / 2.2);
    touch.strength = damp(touch.strength, isOn ? 0.3 + 0.7 * wish : 0, isOn ? FEELS.on : FEELS.off, dt);
    touch.rub = damp(touch.rub, isOn ? rolls : 0, FEELS.rub, dt);
    if (!isOn) {
      free += dt;
      if (touch.strength < 0.01) touch.strength = touch.rub = 0;
      return;
    }
    const isNew = free > FREE;
    free = 0;
    touch.body = near;
    if (!isNew) return;
    touch.hit = max(0, -flight.velocity.dot(touch.up));
    touch.strength = max(touch.strength, 0.3);
    stun = min(LANDING.most, (max(0, touch.hit - LANDING.free * brisk) * LANDING.costs) / brisk);
    on.touch(touch);
  }

  /** it lies on the ground: the nose follows the slope, the ground holds it back, and whoever rolls over rolls along */
  function lie(flight, dt, climbs) {
    const { animal, touch } = flight;
    const { strength, stuff, up } = touch;
    const isTooLow = animal.forward.dot(out) < climbs / hypot(1, climbs);
    // whoever wants to leave is not pulled back
    const share = dt * BENDS.along * (isTooLow ? max(strength, 0.5) : strength * wish);
    bendNose(animal, out, { climb: climbs + (wish < 0.5 ? CLIMBS : 0), up, share });
    if (flight.lift < 0) flight.lift *= exp(-dt * 14 * strength); // the ground holds the body straight
    flight.speed *= exp(-dt * (HOLDS[stuff] * strength + stun * LANDING.takes));
    stun *= exp(-dt * LANDING.takes);
    side.crossVectors(animal.forward, up).normalize();
    const slips = -side.dot(out) * SLIPS * flight.brisk;
    animal.position.addScaledVector(side, ((animal.turnedSpeed ?? 0) * animal.girth + slips) * strength * dt);
  }
  /** close above it: the nose bends up already, so that it glides along instead of hitting the ground */
  function glide(flight, dt) {
    const { animal, brisk } = flight;
    const soft = hold.air * 0.7 + 10 * brisk * (1 - 0.6 * wish);
    if (left.room > soft || animal.forward.dot(out) >= CLIMBS / 2 || isRamming(flight)) return;
    const isDown = left.room < 0;
    bendNose(animal, out, { climb: CLIMBS, up: animal.up, share: dt * (isDown ? BENDS.down : BENDS.near) });
    if (isDown) flight.speed *= 1 - dt * 0.7;
  }

  /** the ground is too far away to be felt */
  function leave(flight, dt) {
    flight.rising = damp(flight.rising, 0, LIFTS, dt);
    left.room = left.skin = Infinity;
    feel(flight, dt, false);
  }
  /** Nobody gets into a world. First the nose turns, as the ground lay in the last step, then the body finds its place upon it */
  function meetGround(flight, dt, stick) {
    const { animal, near, brisk, touch } = flight;
    const { view } = animal.spec;
    out.subVectors(animal.position, near.position).normalize();
    down.copy(out).negate();
    wish = feelWish(flight, stick, dt);
    const air = airOver(near, flight);
    hold.air = air * (1 - wish) * awayFromHoles(animal, near);
    const height = animal.position.distanceTo(near.position) - near.radius;
    if (height > near.highest + animal.length + air * 1.7 + 10 * brisk) return leave(flight, dt);

    const climbs = feelSlope(flight);
    if (climbs !== null) free === 0 ? lie(flight, dt, climbs) : glide(flight, dt);
    // whoever comes down head first has no wall ahead, only the ice that it wants to break
    flight.rising = damp(flight.rising, isRamming(flight) ? 0 : liftAhead(flight), LIFTS, dt);
    animal.position.addScaledVector(out, flight.rising * dt);

    touch.stuff = stuffAt(near, place.copy(animal.position).addScaledVector(out, -roomAt(animal.position, near)));
    hold.soft = (SOFT[touch.stuff] ?? HARD) * view;
    measure(flight, climbs ?? 0);
    const { room } = left;
    if (room < 0) animal.position.addScaledVector(out, -room);
    else if (wish > 0.5 && room < SETTLES.within * view) animal.position.addScaledVector(out, -min(room, SETTLES.fast * brisk * wish * dt));
    if (near.rises) animal.position.addScaledVector(out, near.rises * dt * (1 - smoothstep(...BREATHES, room)));
    touch.place.addScaledVector(out, -roomAt(touch.place, near));
    feel(flight, dt, left.skin - min(0, room) < CLOSE * view);
  }

  return {
    /** A large animal would lie half in the ground where a small one lay a moment ago, and in a pause nobody moves it */
    makeRoom({ position, girth, length }) {
      const near = world.nearest(position);
      const lacks = near ? girth * 1.2 - world.exactRoom(position, near) : 0;
      if (lacks > 0 && lacks < length) position.addScaledVector(out.subVectors(position, near.position).normalize(), lacks);
    },
    /** @param {number} dt @param {import('../flight.js').Flight} flight @param {import('../flight.js').Stick} stick */
    step(dt, flight, stick) {
      if (flight.near) meetGround(flight, dt, stick);
      ceiling.step(dt, flight);
      buttRocks(flight, rocks, on);
    },
  };
}

/** a rock flies off in the direction of the push, and costs a little speed, a large one more */
function buttRocks(flight, rocks, on) {
  const { animal } = flight;
  const rock = rocks?.touch(animal.position, animal.girth * 1.1);
  if (!rock) return;
  out.subVectors(rock.position, animal.position).normalize();
  rocks.push(rock, out, (min(flight.speed, 220) * 1.5) / (1 + rock.radius * 0.12) + 8);
  rock.position.copy(animal.position).addScaledVector(out, rock.radius * 1.1 + animal.girth * 1.15);
  flight.speed *= 1 - min(0.3, rock.radius * 0.026);
  on.bump(rock, out);
}
