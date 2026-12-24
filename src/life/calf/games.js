// The games of a calf: it leaves its place for a while, swims loops, darts ahead, leaps, circles its mother or chases something, and comes back.
import { Vector3 } from 'three';
import { abs, clamp, cos, max, min, PI, round, sin, smoothstep, TAU } from '../../core/math.js';
import { SOCIAL } from '../social.js';

/**
 * long     how long the way is, compared with how far the calf dares to go
 * way      where it leads, measured the same way: x to her left, y up, z ahead. u: how much of the game is over, 0..1. turn: the same as an angle, once
 *          round for every round. once: out and back again, 0 .. 1 .. 0. out: 1 or -1, the side away from her. prey: where that is
 */
const GAMES = {
  loops: {
    long: (rounds) => 5.2 * rounds,
    way: (o, { turn, out }) => o.set(out * 0.45 * (1 - cos(turn)), 0.3 * sin(turn * 0.5) * sin(turn * 0.5), 0.6 * sin(turn)),
  },
  ahead: { long: () => 2.6, way: (o, { u, once, out }) => o.set(out * 0.3 * once, 0.2 * sin(u * TAU), 0.95 * once) },
  leaps: {
    long: () => 3.6,
    way: (o, { turn, once, out }) => o.set(out * 0.35 * once, 0.42 * abs(sin(turn * 0.5)) * min(1, once * 2), 0.5 * once),
  },
  orbit: { long: () => 1.6, way: (o) => o.set(0, 0, 0) }, // its place itself goes round
  chase: { long: () => 2.4, way: (o, { once, prey }) => o.copy(prey).multiplyScalar(once) },
};
const ALONE = ['loops', 'ahead', 'leaps', 'orbit']; // those that need nothing to chase

const moment = { u: 0, turn: 0, once: 0, out: 1, prey: new Vector3() };

const LASTS = [3.5, 16]; // seconds, the shortest and the longest one

/** @param {import('./pair.js').Pair} pair */
export function createGames(pair, berth, random) {
  const { L, temper } = pair;
  const prey = new Vector3(); // seen from the mother, or zero
  let name = 'loops';
  let lasts = 1; // seconds
  let start = 0;
  let rounds = 1;
  const outside = () => (cos(berth.place.angle) >= 0 ? -1 : 1);

  const games = {
    dares: 0, // how far it goes away from its mother, in units
    nerve: 0, // 1 while it plays, falls to 0 when it hurries back
    roam: new Vector3(), // where the game takes it, on top of its place
    /** something worth chasing: a point in the world, or null */
    notice(point) {
      prey.set(0, 0, 0);
      if (!point) return;
      pair.seen(point, prey);
      const far = prey.length();
      // only what lies on its own side, so that the way does not lead through her
      const isFree = prey.x * outside() > 0.25 * L;
      if (isFree && far < games.dares * 1.6) prey.divideScalar(max(far, games.dares));
      else prey.set(0, 0, 0);
    },
    begin(clock) {
      const { body } = pair;
      name = random() < 0.25 && prey.lengthSq() > 0 ? 'chase' : random.pick(ALONE);
      rounds = max(1, round((name === 'leaps' ? 3 : random() < 0.4 ? 2 : 1) * temper.game));
      const long = GAMES[name].long(rounds) * games.dares;
      lasts = clamp(long / (body.length * SOCIAL[body.species].dash * 0.55), LASTS[0], LASTS[1] * max(1, temper.game));
      start = clock;
      games.nerve = 1;
      const eitherWay = () => (random() < 0.5 ? 1 : -1);
      if (name === 'orbit') berth.circle(eitherWay(), 0.16);
      if (name === 'leaps' || (name === 'ahead' && random() < 0.5)) body.turnedGoal += TAU * eitherWay();
    },
    /** follows the way of the game, writes it into roam. Returns how much of it is over, 0..1 */
    play(clock) {
      const u = clamp((clock - start) / lasts);
      moment.u = u;
      moment.turn = u * TAU * rounds;
      moment.once = sin(u * PI);
      moment.out = outside();
      moment.prey.copy(prey);
      GAMES[name].way(games.roam, moment);
      games.roam.multiplyScalar(games.dares * smoothstep(0, 0.12, u) * (1 - smoothstep(0.88, 1, u)) * games.nerve);
      return u;
    },
  };
  return games;
}
