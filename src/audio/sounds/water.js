// Into a sea and out of it, and how it sounds in there: the slap of the water and the bubbles that rush past, the roar of a leap and the drops that rain down
// after it, and the dark of the deep, which is more felt than heard. And the thunder in the clouds of a giant.
import { clamp } from '../../core/math.js';
import { BRIGHT, slowly } from '../synth.js';

const FALLS = 3.2; // seconds for which drops fall after a leap
const HUM = { shallow: 0.035, deep: 0.075 }; // how loud the dark is, right below the surface and far down
const BY_SIZE = 0.35; // how much higher the splash of a small animal sounds
const LOUD = 0.8; // of a splash with all its force

/** Drops that fall back: every one of them a small, bright plop, many at first and then fewer and fewer */
function* paintRain(strip, random) {
  for (const [pitch, share] of [
    [1150, 1],
    [1900, 0.8],
    [2900, 0.55],
    [4300, 0.35],
  ]) {
    const list = [];
    for (let t = 0.02; t < FALLS - 0.1; t += random.span(0.006, 0.05) * (1 + 2.2 * t))
      list.push({ at: t, level: random() ** 3 * share * (1 - t / FALLS) ** 1.4 });
    yield* slowly.clicks(strip, [{ pitch: pitch * random.span(0.9, 1.1), decay: 0.0045, level: 1 }], list);
  }
}
const RAIN = { name: 'rain', seconds: FALLS, rate: BRIGHT, level: 0.12, paint: paintRain };

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 * @param {import('./shelf.js').Shelf} shelf
 */
export function createWater({ context, random, noise, gain, filter, swing, play, whileAsked, hiss, thud, out }, { wet, bubbles }, shelf) {
  shelf.expect(RAIN);
  let dark = null; // built when you dive for the first time, and quiet whenever you are out of the water
  function buildDark() {
    const level = gain(0, out.effects.clear);
    const swell = gain(1, level);
    swing(0.11, gain(0.35, swell.gain));
    play(noise, { to: filter('lowpass', 95, 0.9, gain(2.5, swell)), loop: true, speed: 0.35 });
    // water that moves past, far away. A phone plays only the second one
    for (const [pitch, q, loud, speed] of [
      [260, 2.4, 0.5, 0.07],
      [500, 1.6, 0.22, 0.05],
    ]) {
      const drift = filter('bandpass', pitch, q, gain(loud, swell));
      swing(speed, gain(pitch * 0.42, drift.frequency));
      play(noise, { to: drift, loop: true, speed: 0.5 });
    }
    return level.gain;
  }

  return {
    /** in the water. deep: 0 right below the surface, 1 far down. Call it in every frame, it fades by itself when you stop */
    sea(deep) {
      dark ??= buildDark();
      whileAsked(dark, HUM.shallow + (HUM.deep - HUM.shallow) * clamp(deep), 0.9);
    },
    /** into the water. strength: 0 to 1, size: 1 is a humpback */
    plunge(strength = 1, size = 1) {
      const at = context.currentTime;
      const power = clamp(strength, 0.12, 1);
      const high = size ** -BY_SIZE;
      const loud = (LOUD * power ** 0.8) / high ** 0.4;
      const slap = 0.42 * loud;
      hiss({
        at,
        shape: [
          [0.006, slap],
          [0.09, slap * 0.45],
          [0.34 + 0.3 * power, 0],
        ],
        pitch: 2300 * high,
        q: 0.45,
        to: wet,
        sweep: [[0.3, 900 * high]],
      });
      // and then it closes above you
      hiss({
        at: at + 0.05,
        shape: [
          [0.09, 0.4 * loud],
          [0.45, 0.2 * loud],
          [0.8 + 0.9 * power, 0],
        ],
        type: 'lowpass',
        pitch: 2600 * high,
        q: 0.6,
        to: wet,
        sweep: [[0.7, 210]],
      });
      thud({ at, high: 105 * high, low: 33 * high, seconds: 0.5 + 0.6 * power, level: 0.55 * loud, to: wet });
      bubbles(at + 0.16, 4 + Math.round(12 * power), 1.5, 0.025 * (0.5 + 0.5 * power));
    },
    /** out of the water. The ears come up into the open, and what was carried up with it falls back */
    breach(strength = 1, size = 1) {
      const at = context.currentTime;
      const power = clamp(strength, 0.12, 1);
      const high = size ** -BY_SIZE;
      const loud = LOUD * power ** 0.8;
      hiss({
        at,
        shape: [
          [0.07, 0.42 * loud],
          [0.4, 0.2 * loud],
          [0.8 + 1.1 * power, 0],
        ],
        type: 'lowpass',
        pitch: 420,
        q: 0.5,
        to: wet,
        sweep: [
          [0.2, 6400],
          [1.4, 2400],
        ],
      });
      hiss({
        at: at + 0.03,
        shape: [
          [0.12, 0.2 * loud],
          [0.9 * power + 0.3, 0],
        ],
        pitch: 760 * high,
        q: 1.4,
        to: wet,
        sweep: [[0.5, 1500 * high]],
      });
      thud({ at, high: 85 * high, low: 38 * high, seconds: 0.45 + 0.3 * power, level: 0.34 * loud, to: wet });
      play(shelf.take(RAIN), { at: at + 0.35 + 0.35 * power, speed: 0.85 * high ** 0.6 + 0.1, to: gain(0.5 * loud, ...wet) });
    },
    /** lightning struck somewhere in the clouds around you, and it rolls away. closeness: 1 right beside you, 0 as far as anybody sees in there */
    thunder(closeness) {
      const at = context.currentTime;
      const level = 0.12 + 0.24 * clamp(closeness);
      const crack = level * clamp(closeness) ** 2;
      hiss({
        at,
        shape: [
          [0.015, crack],
          [0.3, 0],
        ],
        pitch: 1500,
        q: 0.4,
        to: wet,
        sweep: [[0.25, 420]],
      });
      /** @type {[number, number][]} */
      const roll = [0.1, 0.55, 0.95, 1.6, 2.1].map((t, i) => [t * random.span(0.8, 1.2), level * (i % 2 ? 0.4 : 1) * random.span(0.7, 1)]);
      /** most of it is felt more than heard, and a breath in the middle is all that a phone can play of it @type {(share: number) => [number, number][]} */
      const rolling = (share) => [...roll.map(([t, loud]) => /** @type {[number, number]} */ ([t, loud * share])), [4.6, 0]];
      hiss({ at: at + 0.03, shape: rolling(0.85), type: 'lowpass', pitch: 170, q: 0.7, to: wet, sweep: [[3.5, 60]] });
      hiss({ at: at + 0.03, shape: rolling(0.27), pitch: 500, to: wet, sweep: [[3.5, 300]] });
      thud({ at, high: 62, low: 26, seconds: 1.8, level: level * 0.78, to: wet, rough: 0.7 });
    },
  };
}
