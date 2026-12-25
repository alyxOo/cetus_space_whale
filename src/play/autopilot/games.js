// What the autopilot plays with a world while it is there, each species in its own way: it dives to the floor of a sea and leaps out of it, rolls on the
// ground, breaks through ice, swims into the clouds of a giant, and lets a geyser throw it up. How it does that stands in games/moves.js.
import { max, min } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { createMoves } from './games/moves.js';

const LONGEST = 95; // seconds on top of those at the bottom. No game takes longer, whatever happens
/** a dive: a share of the way to the floor, but at most so many units for a humpback. A leap: so many body lengths */
const DEPTH = { dive: [0.45, 0.9], most: 380, leap: [2.2, 3.6] };
const RUBS = [5, 9]; // seconds on its back, at least and at most
const RAM = { height: [70, 110], tries: 3 }; // units above the ice from which it comes down, for a humpback, and how often it tries
const REACH = 2600; // units. So far it swims for a geyser
const BEGINS = { ram: 'up', ride: 'go' }; // all others go down first

/** taps: see autopilot.js */
export function createGames({ world, flight, ways, taps }) {
  const moves = createMoves({ world, flight, ways, taps });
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
  /** What each of them needs, or null where it cannot be played. @type {Record<string, (body: any, seconds: number) => object | null>} */
  const needs = {
    dive(body, stays) {
      if (!isOpen(body)) return null;
      const isGas = body.stuff === 'gas';
      const depth = min((isGas ? body.deep : max(room(), 20)) * chance.span(...DEPTH.dive), DEPTH.most * flight.brisk);
      return { depth, stays, isGas, isLively: chance() < 0.6 };
    },
    leap(body) {
      const { length } = flight.animal;
      const depth = length * chance.span(...DEPTH.leap);
      return isOpen(body) && (body.stuff === 'gas' || room() > depth * 1.2) ? { depth, again: length < 6 ? 3 : 1 } : null;
    },
    rub: ({ kind, stuff }) => (kind === 'star' || stuff === 'gas' ? null : { stays: chance.span(...RUBS) }),
    ram({ ice, wake }, stays) {
      const height = chance.span(...RAM.height) * max(0.4, flight.brisk);
      return ice && wake >= 1 ? { height, tries: RAM.tries, stays } : null;
    },
    ride() {
      const vent = findVent();
      return vent && { vent, sung: 0 };
    },
  };
  /** a sea or clouds right below it that let it in. Through ice it has to break first */
  const isOpen = (body) => !body.ice && world.sunk?.(flight.animal.position, body) > -Infinity;
  /** units from the surface to the floor */
  const room = () => moves.clearance() - max(0, flight.altitude);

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
      const names = Object.keys(likes);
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
