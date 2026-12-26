// Where a wild animal goes into a sea or leaps out of it: drops that fly up, foam and a ring on the water. Yours stands in play/happenings/splash.js.
import { cos, round, sin, smoothstep, sqrt, TAU, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

const HUMPBACK = 12.6; // units from nose to tail. All numbers here are for one of these
const HARD = [2, 30]; // units a second, straight down or up: below the first it slips through, from the second on nobody splashes more
const FALLS = 22; // units a second squared
const HIGH = [1, 8]; // units that the drops fly up
const DROPS = [6, 64];
const SPRAY = [1, 7];
const FOAM = [3.5, 9]; // its radius in units
const WHITE = v3(0.78, 0.92, 1);
const RING = v3(0.3, 0.42, 0.5);

const up = v3();
const side = v3();
const ahead = v3();
const spot = v3();

/** @param {number[]} range @param {number} share */
const between = ([least, most], share) => least + (most - least) * share;

/**
 * planet: whose sea it is, speed: straight down or up, in units a second. Tells how hard it was, 0 to 1
 * @param {any} effects see world/effects.js @param {any} world @param {{ body: any, planet: any, speed: number }} what
 */
export function throwUp(effects, world, { body, planet, speed }) {
  const size = body.length / HUMPBACK;
  const strength = smoothstep(HARD[0], HARD[1], speed / size ** 0.5);
  if (planet.stuff === 'gas') return strength;
  up.subVectors(body.position, planet.position);
  const level = planet.ice ? planet.ice.levelAt(up) : planet.level;
  spot.copy(planet.position).addScaledVector(up.normalize(), planet.radius + level);
  side.crossVectors(up, body.forward).normalize();
  ahead.crossVectors(side, up);
  const fast = sqrt(2 * FALLS * between(HIGH, strength) * size);
  const down = v3().copy(up).multiplyScalar(-FALLS);
  /** from a ring around the body, and outward */
  const fling = (lift) => {
    const angle = chance() * TAU;
    const [x, z] = [cos(angle), sin(angle)];
    const rise = lift * chance.span(0.35, 1);
    const place = v3()
      .copy(spot)
      .addScaledVector(side, x * body.girth)
      .addScaledVector(ahead, z * (body.girth + body.length * 0.2));
    const way = v3()
      .copy(up)
      .multiplyScalar(rise)
      .addScaledVector(side, x * rise * 0.5)
      .addScaledVector(ahead, z * rise * 0.5)
      .addScaledVector(body.forward, body.speed * 0.25);
    return { place, way, rise };
  };
  effects.grains(round(between(DROPS, strength)), { kind: 'drop', fall: down }, () => {
    const { place, way, rise } = fling(fast);
    return [place, way, (2 * rise) / FALLS + 0.2, WHITE, size ** 0.75 * (0.05 + 0.2 * chance() ** 2)];
  });
  effects.grains(round(between(SPRAY, strength)), { kind: 'cloud', fall: v3().copy(down).multiplyScalar(0.1) }, () => {
    const { place, way } = fling(fast * 0.6);
    return [place, way, chance.span(0.9, 1.8), WHITE, size * chance.span(0.7, 1.5) * (0.8 + strength)];
  });
  const wide = between(FOAM, strength) * size;
  world.marks?.add(planet, spot, { kind: 'foam', wide, strength: 0.25 + 0.35 * strength });
  const place = v3()
    .copy(spot)
    .addScaledVector(up, 0.12 * size);
  effects.ring(place, up.clone(), body.girth, wide * 2, 1.6, RING, { width: 0.05, power: 0.25 + 0.4 * strength });
  return strength;
}
