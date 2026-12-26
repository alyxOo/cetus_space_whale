// How the autopilot carries out each of its games with a world, step by step and with the stick: down to the floor of a sea, out of it again, over the
// ground on its back, through the ice, up with a geyser. What it does at a star stands in stars.js.
import { abs, clamp, max, min, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';

const DOWN = 0.95; // how steep it goes down: so much down for each part ahead
/** seconds at most down to the water and down in it, for a dive and for a leap. Small animals are slow and take most of them. fast: from so many units up, for a
 * humpback, it hurries */
const SINKS = { above: 34, below: 24, leap: 9, fast: 130 };
const FLOOR = 1.1; // body lengths above the floor of a sea, where it swims along
const NEARLY = { off: 30, counts: 0.3 }; // so many units for a humpback above that it is not there yet, and a second counts only so much of its time down there
const AFTER = 2.2; // seconds that a leap goes on once it is out
const WAY_OUT = 20; // seconds in which it looks for the hole in the ice. Then it makes another one
const BELOW = { fast: 90, slow: 9, brakes: 0.6 }; // units a second for a humpback on the way there. The closer it is the slower it swims, or it would circle round it
const RUN_UP = 38; // units for a humpback, from which it breaks the ice from below
const RIDE = { sings: 300, calls: 9, waits: 26, foot: 0.16, top: 0.72 }; // from so many units it sings to a geyser, calls: seconds of that song, waits: seconds until
// it gives up. foot, top: shares of its height, where it swims in and from where on it has had its fun

/**
 * One game and how far it has come. What else it needs stands in ../games.js, where it begins
 * @typedef {object} Game
 * @property {'dive' | 'leap' | 'rub' | 'ram' | 'ride' | 'ring' | 'hoop'} name
 * @property {any} body  the world
 * @property {string} phase
 * @property {number} since  seconds in this phase
 * @property {number} seconds  and in all
 * @property {number} dt  seconds since the last step
 * @property {number} [stays]  seconds that it wants to be at the bottom
 * @property {import('three').Vector3} [spot]  where the water is deep enough
 * @property {number} [depth]  units below the surface where it goes
 * @property {number} [sinks]  seconds that it has been on its way down below the surface
 * @property {boolean} [isGas]  the clouds of a giant instead of a sea
 * @property {boolean} [isLively]  it comes up in a hurry
 * @property {number} [again]  how many leaps are left
 * @property {number} [outside]  seconds since it came out
 * @property {number} [height]  units above the ice from which it comes down, or above a star while it sings to it
 * @property {boolean} [rises]  it breaks the ice from below, and has got far enough away from it for that
 * @property {number} [tries]  how often it still rams it
 * @property {any} [vent]  the geyser
 * @property {import('../../../world/star/loops.js').Loop} [loop]  the loop of fire
 * @property {number} [sung]  seconds that it has sung to one of these two
 */

/** the closest hole in the ice of a world that an animal fits through, or null */
function findHole({ ice, own, position }, animal) {
  const here = own.inward(v3().subVectors(animal.position, position)).normalize();
  let best = null;
  for (const hole of ice.holes) if (hole.wide > animal.girth * 2 && !(best?.at.distanceTo(here) < hole.at.distanceTo(here))) best = hole;
  return best;
}

/** Each of them gives the stick of this moment, or null when the game is over. taps: see ../../autopilot.js */
export function createMoves({ world, flight, ways, taps }) {
  const out = v3(); // away from the middle of the world
  const ahead = v3();
  const way = v3();

  /** the stick along the ground, and so much up (above 0) or down for each part ahead */
  function lean(climb, turnTo) {
    const { animal, near } = flight;
    out.subVectors(animal.position, near.position).normalize();
    ahead.copy(turnTo ? turnTo.sub(animal.position) : animal.forward);
    ahead.addScaledVector(out, -ahead.dot(out));
    if (ahead.lengthSq() < 1e-3) ahead.crossVectors(out, animal.right);
    return flight.toward(ahead.normalize().addScaledVector(out, climb).normalize());
  }
  const next = (game, phase) => Object.assign(game, { phase, since: 0 });
  /** units to the floor of the sea, or to the ground */
  const clearance = () => world.clearance?.(flight.animal.position, flight.near) ?? flight.altitude;

  /** back to the surface, and out of it, with all its force if it is lively */
  function comeUp(game, isLively) {
    if (!flight.sea) {
      game.outside = (game.outside ?? 0) + game.dt;
      return game.outside > AFTER || !isLively ? null : { ...lean(0.1), fast: true };
    }
    if (game.body.ice) return throughHole(game) ?? breakOut(game);
    return { ...lean(isLively ? 2.2 : 0.7), fast: isLively };
  }
  /** Under a shell of ice there is one way out: first it swims below the hole, and then straight up. Null if there is none any more, or if it takes too long */
  function throughHole({ body, since }) {
    const hole = since > WAY_OUT ? null : findHole(body, flight.animal);
    if (!hole) return null;
    const { animal, brisk } = flight;
    body.own.outward(out.copy(hole.at)).normalize();
    way.copy(out).multiplyScalar(body.radius + hole.rim + animal.length);
    ahead.copy(way.add(body.position)).sub(animal.position);
    const high = ahead.dot(out);
    const aside = way.copy(ahead).addScaledVector(out, -high).length();
    // so far beside the middle of the hole it would be where the ice begins
    if (aside * (hole.rim - body.roof + animal.length) < 0.5 * hole.wide * high) return flight.toward(ahead.normalize());
    const pace = clamp((aside / brisk) * BELOW.brakes, BELOW.slow, BELOW.fast) * brisk;
    return { ...lean(0, way.add(animal.position)), pace };
  }
  /** and whoever does not find it takes a run-up and breaks the ice from below */
  function breakOut(game) {
    const { animal, near, touch, brisk } = flight;
    const below = near.radius + near.roof - animal.position.distanceTo(near.position);
    const room = below + max(0, clearance() - FLOOR * animal.length);
    if (below > min(RUN_UP * brisk, room * 0.8)) game.rises = true;
    else if (touch.strength > 0.2 && game.since % 1 > 0.5) game.rises = false; // that was not hard enough
    return { ...lean(game.rises ? 6 : -0.9), fast: true };
  }

  /** The stick to the place where the water is deep, as low over the land as it is already. Null as soon as a slope leads from here down to it */
  function overWater({ spot, since }) {
    const { animal, altitude, near, sea, brisk } = flight;
    out.subVectors(animal.position, near.position).normalize();
    ahead.subVectors(spot, animal.position);
    const left = ahead.addScaledVector(out, -ahead.dot(out)).length();
    if (sea || since > SINKS.above || left < max(0, altitude) + 40 * brisk) return null;
    return { ...ways.along(near, max(altitude, 40 * brisk), spot), fast: left > 400 * brisk };
  }
  /** Down to that place, fast from high up, and on into the deep, so steep. below: seconds at most in the water. Null when it takes longer, or on a shore */
  function sink(game, steep, below) {
    const { animal, altitude, sea, brisk, touch } = flight;
    if (sea) game.sinks = (game.sinks ?? 0) + game.dt;
    if (sea ? game.sinks > below : game.since > SINKS.above || touch.strength > 0.5) return null;
    const isAhead = !sea && way.subVectors(game.spot, animal.position).normalize().dot(animal.forward) > 0;
    return { ...(isAhead ? flight.toward(way) : lean(-steep)), fast: !sea && altitude > SINKS.fast * brisk };
  }

  return {
    /** down to the floor of a sea, or into the clouds, a while along there and up again */
    dive(game) {
      const { animal, sunk, sea, brisk } = flight;
      const low = FLOOR * animal.length;
      if (game.phase === 'go') {
        const stick = overWater(game);
        if (stick) return stick;
        next(game, 'down');
      }
      if (game.phase === 'down') {
        const stick = sink(game, DOWN, SINKS.below);
        if (!stick || sunk > game.depth || (sea && clearance() < low)) next(game, 'along');
        return stick ?? lean(0);
      }
      if (game.phase === 'along') {
        const missing = game.isGas ? sunk - game.depth : low - clearance();
        if (abs(missing) > NEARLY.off * brisk) game.since -= game.dt * (1 - NEARLY.counts);
        if (game.since > game.stays || !sea) next(game, 'up');
        return lean(clamp(missing / 30, -0.5, 0.7));
      }
      return comeUp(game, game.isLively);
    },
    /** just below the surface, and out of it: once, or again and again as dolphins do on their way */
    leap(game) {
      if (game.phase === 'go') {
        const stick = overWater(game);
        if (stick) return stick;
        next(game, 'down');
      }
      if (game.phase === 'down') {
        const stick = sink(game, 0.8, SINKS.leap);
        if (!stick || flight.sunk > game.depth) next(game, 'up');
        return { ...(stick ?? lean(0)), fast: flight.sunk > 0 || !!stick?.fast };
      }
      const stick = comeUp(game, true);
      if (stick) return stick;
      if (--game.again <= 0) return null;
      Object.assign(next(game, 'down'), { outside: 0, sinks: 0 });
      return lean(-0.4);
    },
    /** down to the ground, over on its back, and along like that */
    rub(game) {
      if (game.phase === 'down') {
        if (flight.touch.strength > 0.25) {
          next(game, 'roll');
          if (!flight.onBack) taps.push(chance() < 0.5 ? 'rollRight' : 'rollLeft');
        } else if (game.since > SINKS.above) return null; // it may be the floor of a sea
        return lean(-0.8);
      }
      if (game.phase === 'roll') {
        if (game.since > game.stays) {
          next(game, 'up');
          if (flight.onBack) taps.push('rollLeft');
        }
        return { ...lean(-0.35), pace: 34 * flight.brisk };
      }
      if (flight.sea) return comeUp(game, false);
      return game.since > 2 ? null : lean(0.6);
    },
    /** up, and down onto the ice as hard as it can. Then into the sea below, and back */
    ram(game) {
      const { animal, altitude, sea, touch } = flight;
      if (sea && game.phase !== 'below' && game.phase !== 'back') next(game, 'below');
      if (game.phase === 'below') {
        if (game.since > game.stays) next(game, 'back');
        return lean(clamp((FLOOR * 2 * animal.length - clearance()) / 40, -0.5, 0.5));
      }
      if (game.phase === 'back') return comeUp(game, true);
      if (game.phase === 'up') {
        if (altitude > game.height || game.since > 9) next(game, 'fall');
        return { ...lean(1.6), fast: true };
      }
      const isBroken = game.body.ice.openAt(way.subVectors(animal.position, game.body.position)) > 0;
      if (!isBroken && touch.strength > 0.2 && game.since > 0.5) {
        if (--game.tries <= 0) return null;
        next(game, 'up');
      }
      return { ...lean(-2.4), fast: true };
    },
    /** to a geyser, a song for it, and into the stream as it blows */
    ride(game) {
      const { vent } = game;
      const { animal, brisk } = flight;
      const isBlowing = vent.power > 0.25;
      const height = way.subVectors(animal.position, vent.place).dot(vent.up);
      const aside = way.addScaledVector(vent.up, -height).length();
      if (game.phase === 'ride') return height > vent.high * RIDE.top || !isBlowing || game.since > 8 ? null : { ...lean(1.4), fast: true };
      if (isBlowing && aside < vent.wide + 8 && height > 0) next(game, 'ride');
      way.copy(vent.place).addScaledVector(vent.up, max(vent.high * RIDE.foot, 12 * brisk));
      const sings = !isBlowing && game.sung < RIDE.calls && way.distanceTo(animal.position) < RIDE.sings;
      if (sings) game.sung += game.dt;
      if (!isBlowing && game.sung >= RIDE.calls && game.since > RIDE.waits) return null;
      return { ...ways.paced(ways.approach(way), way), sing: sings };
    },
  };
}
