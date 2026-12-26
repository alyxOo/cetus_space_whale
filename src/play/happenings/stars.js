// What happens at a star: whoever swims through a loop of fire tears it, with a flash and a burst of sparks, and gas streams along with whoever is thrown out.
import { exp, floor, linear, max, min, sqrt, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

const SPARKS = 90; // of the snap, around the animal
/** two rings of light grow out of the place, one along the ground and one across the way of the animal. share: of the opening of the loop */
const RINGS = [
  { isFlat: true, share: 0.6, seconds: 1.1 },
  { isFlat: false, share: 1, seconds: 1.7 },
];
const STREAM = { rate: 60, seconds: 1.8 }; // sparks a second that fly along with whoever is thrown out, and for how long
const SHAKES = 0.75; // how much the camera trembles
const WHITE = v3(1, 0.86, 0.66);

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createStarfire({ trip, player, effects, audio, hud }) {
  let since = Infinity; // seconds since a loop has snapped around you
  let owed = 0; // what is left of the stream when a part of a spark was due
  let tones = [WHITE]; // the colours of the gas of that star
  const up = v3();

  /** sparks around the body that fly along with it. wild: units a second at which they fly apart */
  function spray(count, wild, [least, most]) {
    const { position, spec } = player();
    const { velocity } = trip().flight;
    const { view } = spec;
    effects.sparks(count, () => [
      chance
        .ball()
        .multiplyScalar(9 * view)
        .add(position),
      chance
        .ball()
        .multiplyScalar(wild * view)
        .addScaledVector(velocity, chance.span(0.25, 1.05)),
      chance.span(least, most),
      chance.pick(tones),
      chance.span(0.25, 0.95) * sqrt(view),
    ]);
  }
  return {
    /** told by play/flight.js */
    on: {
      snap(star, loop) {
        const { position, forward, spec } = player();
        const { view } = spec;
        tones = [WHITE, ...star.spec.loops.ink.map(linear)];
        since = owed = 0;
        up.subVectors(position, star.position).normalize();
        spray(SPARKS, 130, [0.8, 2.4]);
        for (const { isFlat, share, seconds } of RINGS) {
          const wide = max(60 * view, loop.radius * share);
          effects.ring(position, isFlat ? up : forward, 6 * view, wide, seconds, tones[2], { width: 0.045, power: 1.5 });
        }
        audio.flare(1, 0);
        trip().view.shake(SHAKES);
        hud.learned('hoop');
      },
    },
    /** @param {number} dt */
    update(dt) {
      if (since > STREAM.seconds) return;
      since += dt;
      owed += dt * STREAM.rate * exp(-since * 1.2);
      const count = min(8, floor(owed));
      owed -= count;
      if (count) spray(count, 40, [0.5, 1.3]);
    },
    forget() {
      since = Infinity;
    },
  };
}
