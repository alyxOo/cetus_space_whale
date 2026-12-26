// Ice under a load: it creaks, cracks run ahead of whoever slides over it, and where it is rammed it breaks open, with splinters, spray and one crack that rolls
// away over the whole shell. The hole itself stands in world/bodies/ice.js.
import { clamp, max, TAU, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { createCracks } from './cracks.js';
import { tonesOf } from './tones.js';

const BREAKS = 38; // units a second straight against it, for a humpback, that break it at once. Weaker blows at the same place add up
const HOLE = { lengths: 1.4, shell: 0.24 }; // its radius: so many lengths of the animal, and at least this share of how thick the ice is
const CREAKS = [0.5, 2.1]; // seconds between two cracks while somebody slides over it with all its weight
const SHAKES = { cracks: 0.3, breaks: 0.85 };
const WHITE = v3(0.8, 0.92, 1);
const FALLS = 22; // units a second squared, for a humpback
/** what flies up when it breaks: how many, of which size in units, how fast up and to the side in units a second, for how long, and how fast it falls */
const BURST = [
  { kind: 'chip', count: 90, size: [0.12, 0.62], up: [8, 34], out: [3, 20], seconds: [1.4, 3.2], fall: 1 },
  { kind: 'drop', count: 130, size: [0.06, 0.24], up: [10, 38], out: [1, 13], seconds: [1.4, 3.2], fall: 1 },
  { kind: 'sheet', count: 26, size: [2, 4.4], up: [8, 26], out: [2, 9], seconds: [1.1, 2], fall: 0.9 },
  { kind: 'cloud', count: 30, size: [2.4, 5.4], up: [4, 20], out: [3, 14], seconds: [2, 4], fall: 0.14 },
];

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createIceWork({ trip, player, effects, audio }) {
  const { crack, star, ring, update } = createCracks({ marks: () => trip().world.marks, player });
  let wait = 0; // until it creaks again
  const up = v3();
  const side = v3();
  const ahead = v3();
  const from = v3();

  /** splinters, water and spray. at: from the middle of the world, wide: radius of the hole, power: 0 to 1 */
  function burst(body, at, wide, power) {
    const animal = player();
    const { view } = animal.spec;
    const tones = tonesOf(body, 'ice');
    up.copy(at).normalize();
    side.crossVectors(up, animal.forward).normalize();
    const fall = v3()
      .copy(up)
      .multiplyScalar(-FALLS * view ** 0.8);
    for (const { kind, count, size, up: high, out, seconds, fall: falls } of BURST) {
      const much = Math.round(count * (0.55 + 0.45 * power));
      effects.grains(much, { kind, fall: fall.clone().multiplyScalar(falls) }, () => {
        const toward = v3()
          .copy(side)
          .applyAxisAngle(up, chance() * TAU);
        const far = chance() ** 0.5;
        const spot = v3()
          .copy(body.position)
          .add(at)
          .addScaledVector(toward, far * wide * 0.95);
        const push = v3()
          .copy(up)
          .multiplyScalar(chance.span(...high) * (1.15 - 0.5 * far) * (0.6 + 0.5 * power) * view ** 0.6)
          .addScaledVector(toward, chance.span(...out) * view ** 0.6);
        const colour = v3().lerpVectors(WHITE, tones.usual, kind === 'chip' ? 0.6 * chance() : 0.2);
        return [spot, push, chance.span(...seconds) * view ** 0.25, colour, chance.span(...size) * view];
      });
    }
  }

  return {
    /** Somebody has run against it. touch: see play/flight.js. Tells whether it has broken */
    blow(touch) {
      const { body, hit, up: away } = touch;
      const { spec, length } = player();
      const { brisk } = trip().flight;
      const at = v3().subVectors(touch.place, body.position);
      const isBelow = away.dot(at) < 0;
      const force = (hit * (trip().company?.now.force ?? 1)) / (BREAKS * brisk); // narwhals know where it is thin
      const thick = max(0, body.exactGround(touch.place) - body.roof);
      const wide = max(HOLE.lengths * length, HOLE.shell * thick);
      const does = body.ice?.ram(at, force, wide, isBelow ? hit * 0.5 : -hit * 0.4) ?? 'holds';
      if (does === 'holds') {
        if (force < 0.2) return false;
        star(body, at, 4, { reach: 16 * spec.view, wide: 0.45 });
        audio.crack(0.3 * clamp(force), 0);
        return false;
      }
      audio.crack(1, chance.span(-0.5, 0.5));
      if (does === 'cracks') {
        star(body, at, 7, { reach: wide * 2.4, wide: 0.7 });
        trip().view.shake(SHAKES.cracks);
        return false;
      }
      audio.shatter(spec.view);
      trip().view.shake(SHAKES.breaks);
      burst(body, at, wide, clamp(force * 0.6));
      ring(body, at, wide * 1.32, 0.9);
      ring(body, at, wide * 2, 0.5);
      star(body, at, 11, { from: wide * 1.02, reach: wide * 2.2, wide: 0.55 });
      star(body, at, 2, { from: wide * 1.02, reach: 560 * spec.view, wide: 0.7 }); // and they roll away
      return true;
    },
    /** whoever slides over it with its weight makes it creak, and cracks run ahead. pace: 1 is usual */
    press(touch, pace, dt) {
      const { stuff, strength, body } = touch;
      if (stuff !== 'ice' && stuff !== 'crystal') return;
      wait -= dt * strength * (0.4 + 0.6 * pace);
      if (wait > 0) return;
      wait = chance.span(...CREAKS);
      const { forward, spec, length } = player();
      const at = v3().subVectors(touch.place, body.position);
      up.copy(at).normalize();
      ahead.copy(forward).applyAxisAngle(up, chance.span(-0.7, 0.7));
      crack(body, from.copy(at).addScaledVector(forward, length * 0.3), ahead, {
        reach: chance.span(22, 90),
        wide: chance.span(0.35, 0.65),
      });
      if (stuff === 'ice') audio.crack(chance.span(0.05, 0.4) * strength, clamp(chance.span(-0.6, 0.6), -1, 1));
      else if (spec) audio.land('crystal', 0.05, spec.view);
    },
    /** @param {number} dt */
    update,
  };
}
