// What flies about when somebody breaks through the surface of a sea: the crown of drops of a dive, the fountain of a leap, spray, rings and foam on the
// water, and the bubbles that are torn along into the deep. In the clouds of a giant there is only mist.
import { later } from '../../core/clock.js';
import { clamp, cos, max, round, sin, smoothstep, sqrt, TAU, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

const FALLS = 22; // units a second squared, for everything that is thrown up here. The splash of a dolphin is small and over soon, that of a whale takes its time
const HARD = [3, 78]; // units a second, straight down or up, for a humpback: below the first it slips in, from the second on it is the greatest splash there is
/**
 * how high drops fly for a humpback, softly and with all its force, how many there are, and how much spray. outward: how much of their way goes to the side,
 * along: how much of the speed of the body they take along, at least and at most. A fountain rises with whoever leaps out of the water, and rains down after it
 */
const LOOKS = {
  crown: { high: [1.5, 11], drops: [14, 120], spray: [3, 14], outward: 0.5, along: [0, 0.1] },
  fountain: { high: [2, 13], drops: [24, 230], spray: [6, 30], outward: 0.6, along: [0.05, 0.92] },
};
const FOAM = [5, 13]; // its radius for a humpback
/** the rings that run over the water: seconds until they begin, and how strong and wide they are */
const RINGS = [
  { wait: 0, share: 1 },
  { wait: 0.32, share: 0.7 },
  { wait: 0.75, share: 0.45 },
];
const WHITE = v3(0.78, 0.92, 1);
const NIGHT = 0.08; // the sine of how high the sun stands. Below that the drops would be black, and tiny things in the water light up instead

/** 0 to 1, how hard somebody hits the water. speed: units a second, straight down or up. brisk: how fast its kind is, 1 is a humpback */
export const strengthOf = (speed, brisk) => smoothstep(...HARD, speed / brisk);
/** @param {number[]} range @param {number} share */
const between = ([least, most], share) => least + (most - least) * share;
/** the same colour, as bright as it should be */
const lit = (out, colour, bright) => out.copy(colour).multiplyScalar(bright / max(colour.x, colour.y, colour.z, 1e-3));

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createSplash({ trip, player, effects }) {
  const up = v3();
  const down = v3(); // how things fall here
  const spot = v3();
  const side = v3();
  const ahead = v3();
  const water = v3();
  const glow = v3();
  const a = v3();
  let isNight = false;

  /** a drop or a puff on its way: a place on a ring around the spot, which is longer than wide, as the body is, and where it flies from there */
  function fling(fast, { outward, along }) {
    const { girth, length, forward } = player();
    const angle = chance() * TAU;
    const [x, z] = [cos(angle), sin(angle)];
    const wide = girth * chance.span(0.5, 1.25);
    const lift = fast * chance.span(0.35, 1);
    const place = v3()
      .copy(spot)
      .addScaledVector(side, x * wide)
      .addScaledVector(ahead, z * (wide + length * 0.16));
    const way = v3()
      .copy(up)
      .multiplyScalar(lift)
      .addScaledVector(side, x * lift * outward * chance.span(0.4, 1))
      .addScaledVector(ahead, z * lift * outward * chance.span(0.4, 1))
      .addScaledVector(forward, trip().flight.speed * chance.span(along[0], along[1]));
    return { place, way };
  }

  const splash = {
    up,
    down,
    spot,
    side,
    /** of a drop. size: 1 is a humpback, most: the largest ones in units */
    dropSize: (size, most) => size ** 0.75 * (0.04 + most * chance() ** 2),
    white: WHITE,
    /** where the surface of this world is right below the animal or above it, and what its water looks like. Call it before anything else */
    look(body) {
      const { position, forward } = player();
      up.subVectors(position, body.position);
      const level = body.ice ? body.ice.levelAt(up) : body.level;
      down.copy(up.normalize()).multiplyScalar(-FALLS);
      spot.copy(body.position).addScaledVector(up, body.radius + level);
      side.crossVectors(up, forward).normalize();
      ahead.crossVectors(side, up);
      lit(water, body.medium?.top ?? body.air, 1);
      lit(glow, body.medium?.glow ?? body.air, 0.9);
      isNight = a.subVectors(trip().world.sun.position, position).normalize().dot(up) < NIGHT;
    },
    /** units a second at which something has to begin to get so high for an animal of this size */
    speedFor: (high) => sqrt(2 * FALLS * high),
    /** seconds until it is back again */
    airtime: (speed) => (2 * speed) / FALLS,

    /** drops and spray that fly up from the water. kind: crown or fountain */
    throwUp(kind, strength) {
      const look = LOOKS[kind];
      const size = player().spec.view;
      const fast = splash.speedFor(between(look.high, strength) * size);
      const tone = v3().lerpVectors(WHITE, water, 0.45);
      const count = round(between(look.drops, strength));
      effects.grains(count, { kind: 'drop', fall: down }, () => {
        const { place, way } = fling(fast, look);
        return [place, way, clamp(splash.airtime(way.dot(up)), 0.3, 2.4) + 0.2, tone, splash.dropSize(size, 0.25)];
      });
      effects.grains(round(between(look.spray, strength)), { kind: 'cloud', fall: v3().copy(down).multiplyScalar(0.1) }, () => {
        const { place, way } = fling(fast * 0.62, look);
        return [place, way, chance.span(0.9, 1.7) + 0.6 * strength, WHITE, size * chance.span(0.8, 1.6) * (0.8 + 1.5 * strength)];
      });
      if (!isNight) return;
      effects.sparks(round(count * 0.4), () => {
        const { place, way } = fling(fast * 0.8, look);
        return [place, way, chance.span(0.5, 1.4), glow, size ** 0.75 * chance.span(0.08, 0.26)];
      });
    },
    /** rings that run over the water, and foam that stays for a while */
    stirSurface(body, strength) {
      const { spec, girth, forward, length } = player();
      const wide = between(FOAM, strength) * spec.view;
      const along = a.copy(forward).multiplyScalar(length * 0.3);
      trip().world.marks.add(body, spot, { kind: 'foam', wide, strength: 0.35 + 0.65 * strength, along });
      const place = v3()
        .copy(spot)
        .addScaledVector(up, 0.12 * spec.view);
      const axis = up.clone();
      const tone = v3()
        .lerpVectors(water, WHITE, 0.4)
        .multiplyScalar(isNight ? 0.35 : 0.5);
      for (const { wait, share } of RINGS) {
        const look = { width: 0.045, power: share * (0.3 + 0.5 * strength) };
        later(wait, () => effects.ring(place, axis, girth, wide * (1.2 + 1.3 * share), 1.5 + strength, tone, look));
      }
    },
    /** a cloud of bubbles that goes down with the animal */
    tearDown(strength) {
      const { spec, position, girth } = player();
      const { velocity } = trip().flight;
      const size = spec.view;
      const how = { up, push: a.copy(velocity).multiplyScalar(0.7), size: size ** 0.8 * 0.55, around: girth * 1.6, top: spot };
      effects.bubbles(position, round(8 + 44 * strength), how);
      effects.sparks(round(3 + 9 * strength), () => [
        chance
          .ball()
          .multiplyScalar(girth * 1.5)
          .add(position),
        v3().copy(velocity).multiplyScalar(chance.span(0.1, 0.5)),
        chance.span(0.7, 1.6),
        water,
        size * chance.span(1, 2.4) * (0.7 + strength),
        true,
      ]);
    },
    /** the clouds of a giant close and open again */
    stirClouds(body, strength) {
      const { spec, position, forward } = player();
      const { speed } = trip().flight;
      const size = spec.view;
      effects.sparks(round(8 + 30 * strength), () => [
        chance
          .ball()
          .multiplyScalar(7 * size)
          .addScaledVector(forward, -4 * size)
          .add(position),
        chance
          .ball()
          .multiplyScalar(14 * size)
          .addScaledVector(forward, speed * 0.45),
        chance.span(1.2, 2.8),
        body.air,
        chance.span(4, 11) * size,
        true,
      ]);
    },
  };
  return splash;
}
