// Geysers, volcanoes, whirls of dust and fountains of light: the rumble before, the blast, and the push when one of them throws you up.
// The roar while they blow is one of the places that hum, see places.js.
import { clamp } from '../../core/math.js';

/** the blast at the beginning. body: how deep it is, in Hz, bright: where the hiss goes, loud: how loud the two are */
const BLASTS = {
  geyser: { body: [82, 34], hiss: [700, 5200], loud: [0.34, 0.3], seconds: 1.9 },
  volcano: { body: [64, 22], hiss: [260, 900], loud: [0.45, 0.32], seconds: 3.2 },
  sparks: { body: [130, 60], hiss: [2400, 7800], loud: [0.16, 0.1], seconds: 1.5 },
  whirl: { body: [70, 40], hiss: [240, 760], loud: [0.1, 0.16], seconds: 2.4 },
};
const GLASS = [74, 81, 86, 90, 93, 98, 102]; // about these notes ring in a fountain of light

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 * @param {() => import('../music.js').Music} currentMusic
 */
export function createVentSounds({ context, random, gain, panner, hiss, thud, out }, { ping }, currentMusic) {
  /** the way to the ear. closeness: 0..1, what is far away is quiet and comes more out of the deep water */
  const from = (closeness, pan) => {
    const near = clamp(closeness);
    const side = panner(clamp(pan, -0.8, 0.8), gain(near ** 1.4, out.effects.water, gain(0.55 - 0.3 * near, out.effects.reverb)));
    return side;
  };
  return {
    /** the ground trembles: it is about to blow */
    rumble(closeness, pan = 0) {
      const at = context.currentTime;
      const to = from(closeness, pan);
      hiss({
        at,
        shape: [
          [1.5, 0.42],
          [2.3, 0],
        ],
        type: 'lowpass',
        pitch: 60,
        q: 0.9,
        to,
        sweep: [[1.6, 190]],
      });
      for (let i = 0; i < 5; i++)
        thud({ at: at + 0.15 + i * 0.3 + random() * 0.1, high: 58, low: 30, seconds: 0.3, level: 0.095 + i * 0.038, to, rough: 1.2 });
    },
    /** kind: see data/vents.js */
    eruption(kind, closeness, pan = 0) {
      const { body, hiss: colour, loud, seconds } = BLASTS[kind];
      const at = context.currentTime;
      const to = from(closeness, pan);
      thud({ at, high: body[0], low: body[1], seconds: seconds * 0.8, level: loud[0], to });
      hiss({
        at,
        shape: [
          [0.05, loud[1]],
          [seconds * 0.4, loud[1] * 0.55],
          [seconds, 0],
        ],
        pitch: colour[0],
        q: 0.5,
        to,
        sweep: [[0.5, colour[1]]],
      });
      if (kind !== 'sparks') return;
      for (let i = 0; i < 16; i++)
        ping({
          at: at + 0.05 + i * 0.09 * random.span(0.7, 1.3),
          note: currentMusic().tuned(random.pick(GLASS)),
          seconds: random.span(0.4, 1.1),
          level: 0.05 * random.span(0.4, 1),
          to: [to],
        });
    },
    /** it carries you up */
    lift() {
      const at = context.currentTime;
      hiss({
        at,
        shape: [
          [0.25, 0.3],
          [1.1, 0.16],
          [2.2, 0],
        ],
        pitch: 320,
        q: 0.7,
        to: [out.effects.clear, gain(0.4, out.effects.reverb)],
        sweep: [
          [0.8, 2100],
          [2.1, 420],
        ],
      });
    },
  };
}
