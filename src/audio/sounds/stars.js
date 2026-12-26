// The loops of fire on a star: how they hum when you are close, and how one of them snaps and throws you out into space. How a star rings after a song stands with
// everything else that answers one, in chimes.js.
import { clamp } from '../../core/math.js';
import { hertz } from '../music/notation.js';

/** what hums: [about which note, how loud, how far out of tune in cents]. The two that are nearly the same beat against each other */
const COIL = [
  [33, 0.5, 0],
  [33, 0.42, 11],
  [40, 0.2, -5],
  [45, 0.16, 0],
];
const FLICKER = { fast: 6.7, slow: 0.31 }; // times a second

/** gas that a magnet holds: it hums as a coil does under current, for HUMS in places.js */
export const LOOP_HUM = {
  level: 0.23,
  build({ noise, gain, filter, swing, play }, to) {
    const colour = filter('lowpass', 360, 1.6, gain(0.55, to));
    swing(FLICKER.slow, gain(130, colour.frequency));
    const flicker = gain(0.8, colour);
    swing(FLICKER.fast, gain(0.13, flicker.gain));
    play(noise, { to: filter('bandpass', 2900, 0.8, gain(0.05, flicker)), loop: true });
    return COIL.map(([note, loud, cents]) => ({
      note,
      pitch: swing(hertz(note), gain(loud, flicker), { type: 'sawtooth', cents }).frequency,
    }));
  },
};

const SPARKLE = [74, 78, 81, 86, 90, 93]; // about these notes the last of the gas glitters
/** the crack as it tears, and the rush of the gas that carries you along. See hiss() in engine/bursts.js */
const CRACK = {
  shape: /** @type {[number, number][]} */ ([
    [0.004, 0.3],
    [0.07, 0.17],
    [0.5, 0],
  ]),
  sweep: /** @type {[number, number][]} */ ([[0.32, 420]]),
};
const RUSH = {
  shape: /** @type {[number, number][]} */ ([
    [0.35, 0.24],
    [1.3, 0.15],
    [3.2, 0],
  ]),
  sweep: /** @type {[number, number][]} */ ([
    [0.7, 1900],
    [3.1, 240],
  ]),
};

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 * @param {() => import('../music.js').Music} currentMusic
 */
export function createStarSounds({ context, random, gain, panner, hiss, thud, out }, { ping }, currentMusic) {
  return {
    /** a loop of fire snaps. closeness: 0 to 1, 1 if it is you who tears it */
    flare(closeness, pan = 0) {
      const near = clamp(closeness);
      const at = context.currentTime;
      const to = panner(clamp(pan, -0.8, 0.8), gain(near ** 1.4, out.effects.clear, gain(0.55, out.effects.reverb)));
      hiss({ at, ...CRACK, pitch: 5200, q: 0.5, to });
      thud({ at, high: 92, low: 25, seconds: 1.9, level: 0.32, to });
      // the string of a harp as long as a world
      for (const [note, level] of [
        [33, 0.07],
        [45, 0.045],
      ])
        ping({
          at,
          note: currentMusic().tuned(note),
          seconds: 1.5,
          level,
          type: 'sawtooth',
          bright: 1500,
          slide: -31,
          bend: 0.09,
          to: [to],
        });
      hiss({ at: at + 0.04, ...RUSH, pitch: 380, q: 0.6, to });
      for (let i = 0; i < 9; i++)
        ping({
          at: at + 0.25 + i * 0.13 * random.span(0.7, 1.4),
          note: currentMusic().tuned(random.pick(SPARKLE)),
          seconds: random.span(0.4, 1),
          level: 0.024 * random.span(0.4, 1) * (1 - i / 12),
          to: [to],
        });
    },
  };
}
