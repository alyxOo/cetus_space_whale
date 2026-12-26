// What the autopilot plays with a world while it is there, each species in its own way: it dives to the floor of a sea and leaps out of it, rolls on the
// ground, breaks through ice, swims into the clouds of a giant, and lets a geyser throw it up. At a star it sings until all of it rings, and swims through a loop of
// fire. How it does that stands in games/moves.js and games/stars.js.
import { clamp, cos, max, min, sin, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { createMoves } from './games/moves.js';
import { createStarMoves } from './games/stars.js';

const LONGEST = 95; // seconds on top of those at the bottom. No game takes longer, whatever happens
/** a dive: a share of the way to the floor, but at most so many units for a humpback. A leap: so many body lengths */
const DEPTH = { dive: [0.45, 0.9], most: 380, leap: [2.2, 3.6] };
/** There may be land where it would come down. It looks for water in circles around it, so many units farther away than that for a humpback, ahead first and at last
 * behind. least: how deep it is for a dive */
const WATER = { least: 46, rings: [0, 260, 560, 1000, 1600], turns: [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.14] };
const RUBS = [5, 9]; // seconds on its back, at least and at most
const RAM = { height: [70, 110], tries: 3 }; // units above the ice from which it comes down, for a humpback, and how often it tries
const REACH = 2600; // units. So far it swims for a geyser
const BEGINS = { dive: 'go', leap: 'go', ram: 'up', ride: 'go', ring: 'sing', hoop: 'go' }; // all others go down first
const AT_STARS = ['ring', 'hoop']; // nobody plays these anywhere else, and nothing else there
const RINGS = { seconds: [5, 8], high: [0.04, 0.2] }; // so long it sings to a star, and so many radii above its ground, at least and at most
const TURNS = 0.5; // a loop of fire behind it counts as so much farther away for each part that it lies aside

/** taps: see autopilot.js */
export function createGames({ world, flight, ways, taps }) {
  const moves = { ...createMoves({ world, flight, ways, taps }), ...createStarMoves({ flight, ways }) };
  /** @type {import('./games/moves.js').Game | null} */
  let game = null; // the one that is going on

  /** a geyser close enough, or null */
  function findVent() {
    let best = null;
    let least = REACH;
    for (const vent of world.vents?.list ?? []) {
      const far = vent.place.distanceTo(flight.animal.position);
      if (far < least) [best, least] = [vent, far];
    }
    return best;
  }
  /** the loop of fire that it gets through soonest, or null while none of them stands */
  function findLoop({ loops }) {
    const { position, forward } = flight.animal;
    let best = null;
    let least = Infinity;
    for (const loop of loops?.list ?? []) {
      const far = ahead.subVectors(loop.place, position).length();
      const score = far * (1 + TURNS * (1 - ahead.dot(forward) / far));
      if (loops.isWhole(loop) && score < least) [best, least] = [loop, score];
    }
    return best;
  }
  const ahead = v3();
  const aside = v3();
  /** the closest place on the surface of a sea that is so deep there, or null. The clouds of a giant are deep everywhere */
  function findWater(body, deep) {
    const { animal, brisk, altitude } = flight;
    const isDeep = (p) => body.stuff === 'gas' || -body.floor(p) > deep;
    const spot = v3();
    const land = (far, turn) => {
      spot.copy(animal.position).addScaledVector(ahead, far * cos(turn));
      spot
        .addScaledVector(aside, far * sin(turn))
        .sub(body.position)
        .setLength(body.radius)
        .add(body.position);
      return isDeep(spot);
    };
    const up = v3().subVectors(animal.position, body.position).normalize();
    aside.crossVectors(up, animal.forward);
    if (aside.lengthSq() < 0.01) aside.crossVectors(up, animal.up);
    ahead.crossVectors(aside.normalize(), up);
    const slope = max(0, altitude); // so far ahead it comes down, see moves.js
    for (const far of WATER.rings) for (const turn of WATER.turns) if (land(slope + far * max(0.5, brisk), turn)) return spot;
    return null;
  }
  /** What each of them needs, or null where it cannot be played. @type {Record<string, (body: any, seconds: number) => object | null>} */
  const needs = {
    dive(body, stays) {
      const spot = isOpen(body) ? findWater(body, WATER.least * max(0.5, flight.brisk)) : null;
      if (!spot) return null;
      const isGas = body.stuff === 'gas';
      const depth = min((isGas ? body.deep : -body.floor(spot)) * chance.span(...DEPTH.dive), DEPTH.most * flight.brisk);
      return { spot, depth, stays, isGas, isLively: chance() < 0.6 };
    },
    leap(body) {
      const { length } = flight.animal;
      const depth = length * chance.span(...DEPTH.leap);
      const spot = isOpen(body) ? findWater(body, depth * 1.2) : null;
      return spot && { spot, depth, again: length < 6 ? 3 : 1 };
    },
    rub: ({ stuff }) => (stuff === 'gas' ? null : { stays: chance.span(...RUBS) }),
    ram({ ice, wake }, stays) {
      const height = chance.span(...RAM.height) * max(0.4, flight.brisk);
      return ice && wake >= 1 ? { height, tries: RAM.tries, stays } : null;
    },
    ride() {
      const vent = findVent();
      return vent && { vent, sung: 0 };
    },
    ring({ radius, wake }) {
      const height = clamp(flight.altitude / radius, ...RINGS.high) * radius; // as high as it is anyway, so that one sees the ground that rings
      return wake >= 1 ? { stays: chance.span(...RINGS.seconds), height } : null;
    },
    hoop(body) {
      const loop = findLoop(body);
      return loop && { loop, sung: 0 };
    },
  };
  /** a world with a sea or clouds that let it in. Through ice it has to break first */
  const isOpen = (body) => !body.ice && world.sunk?.(flight.animal.position, body) > -Infinity;

  return {
    /** the name of the one that is going on, or null */
    get current() {
      return game && game.name;
    },
    /**
     * Begins one of those that its kind likes and that this world has. Returns whether there is any
     * @param {import('../../world/bodies/record.js').Body} body
     * @param {import('./temper.js').Temper} temper
     */
    begin(body, { games: likes, stays }) {
      const names = Object.keys(likes).filter((name) => AT_STARS.includes(name) === (body.kind === 'star'));
      while (names.length) {
        let pick = chance() * names.reduce((sum, name) => sum + likes[name], 0);
        const name = /** @type {import('./games/moves.js').Game['name']} */ (names.find((n) => (pick -= likes[n]) <= 0) ?? names[0]);
        names.splice(names.indexOf(name), 1);
        const more = needs[name](body, chance.span(...stays));
        if (!more) continue;
        game = { name, body, phase: BEGINS[name] ?? 'down', since: 0, seconds: 0, dt: 0, ...more };
        return true;
      }
      return false;
    },
    /** Somebody who steered has let go below the ice of a world. Now it looks for the hole, or breaks out, as at the end of a game */
    surface(body) {
      game = { name: 'ram', body, phase: 'back', since: 0, seconds: 0, dt: 0, stays: 0, tries: 0 };
    },
    /** the stick for the one that is going on, or null when it has just ended */
    step(dt) {
      game.dt = dt;
      game.seconds += dt;
      game.since += dt;
      const isInTime = flight.near === game.body && game.seconds < LONGEST + (game.stays ?? 0);
      const stick = isInTime ? moves[game.name](game) : null;
      if (!stick) game = null;
      return stick;
    },
    /** something more important has come up */
    stop() {
      if (game?.name === 'rub' && flight.onBack) taps.push('rollLeft');
      game = null;
    },
  };
}
