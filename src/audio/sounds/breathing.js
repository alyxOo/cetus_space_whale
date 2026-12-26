// The blow of the whales: a burst of air, then a deep breath in. Fish have none.
import { clamp, exp } from '../../core/math.js';

/** How each grown animal breathes out: seconds, pitch of the rush in Hz, strength. The larger the animal, the longer and deeper */
const BREATH = {
  humpback: [1.0, 430, 0.5],
  bluewhale: [1.7, 270, 0.6],
  spermwhale: [1.15, 360, 0.5],
  orca: [0.6, 760, 0.42],
  dolphin: [0.27, 1500, 0.3],
  narwhal: [0.45, 950, 0.32],
};
const BY_SIZE = 0.85; // how closely length and pitch of a breath follow the size, in the table from the dolphin up to the humpback and within a species

/** @param {import('../engine.js').Engine} engine */
export function createBreathing({ context, gain, filter, panner, hiss, out }) {
  /** the burst itself, the spray above it and the hollow tone of the nose */
  function breatheOut(at, [seconds, pitch], loud, to) {
    hiss({
      at,
      shape: [
        [0.025, loud],
        [seconds * 0.35, loud * 0.6],
        [seconds, 0],
      ],
      pitch: pitch * 1.9,
      q: 0.55,
      to,
      sweep: [[seconds, pitch * 0.9]],
    });
    hiss({
      at,
      shape: [
        [0.02, loud * 0.35],
        [seconds * 0.6, 0],
      ],
      type: 'highpass',
      pitch: 3600,
      q: 0.4,
      to,
    });
    hiss({
      at: at + 0.01,
      shape: [
        [0.05, loud * 0.5],
        [seconds * 0.8, 0],
      ],
      pitch: pitch * 3.1,
      q: 7,
      to,
      sweep: [[seconds * 0.8, pitch * 2.5]],
    });
  }
  function breatheIn(at, [seconds, pitch], loud, to) {
    hiss({
      at,
      shape: [
        [seconds * 0.3, loud * 0.32],
        [seconds * 0.62, loud * 0.2],
        [seconds * 0.7, 0],
      ],
      pitch: pitch * 1.5,
      q: 1.8,
      to,
      sweep: [[seconds * 0.65, pitch * 2.6]],
    });
  }

  return {
    /** size: 1 is a grown one. A calf blows shorter and higher */
    blow(species = 'humpback', { distance = 0, pan = 0, strength = 1, size = 1 } = {}) {
      if (!BREATH[species]) return;
      const [usual, deep, level] = BREATH[species];
      const seconds = usual * size ** BY_SIZE;
      const breath = /** @type {[number, number]} */ ([seconds, deep / size ** BY_SIZE]);
      const loud = (level * strength) / (1 + distance / 60);
      if (loud < 0.01) return;
      const at = context.currentTime;
      const place = panner(clamp(pan, -0.9, 0.9), distance ? out.voices.water : out.effects.clear);
      const to = [
        filter('lowpass', 900 + 15000 * exp(-distance / 300), 0.5, place),
        gain(0.4, distance ? out.voices.reverb : out.effects.reverb),
      ];
      breatheOut(at, breath, loud, to);
      breatheIn(at + seconds + 0.14, breath, loud, to);
    },
  };
}
