// What strange places sound like. Black holes, giants, ice, stars, pulsars and everything that blows out of a ground hum while you are near, comets pass, pulsars tick.
import { clamp, exp, floor, min } from '../../core/math.js';
import { hertz } from '../music/notation.js';
import { DEEP, slowly } from '../synth.js';
import { NEBULAE_HUM } from './nebulae.js';
import { ringing } from './ringing.js';
import { LOOP_HUM } from './stars.js';

/** @typedef {import('../engine.js').Engine} Engine */
/** @typedef {import('./ringing.js').Ringing} Ringing */
/** @typedef {import('./shelf.js').Shelf} Shelf */

/** Ice that cracks: in a sheet of ice high notes run ahead of the low ones, so every crack falls like a drop of light */
function* paintIce(strip, random) {
  let at = 0.2;
  while (at < 8.6) {
    const seconds = random.span(0.05, 0.16);
    const top = random.span(3200, 6200);
    const loud = random.span(0.15, 1) ** 2;
    yield* slowly.tone(strip, {
      at,
      seconds,
      pitch: (u) => 260 + (top - 260) * exp(-u * 5),
      level: (u) => loud * (1 - u) ** 2 * min(1, u * 60),
      overtones: [1, 0.3, 0.12],
    });
    at += random() < 0.35 ? random.span(0.04, 0.12) : random.span(0.3, 1.5);
  }
  yield* slowly.rush(strip, { seconds: 9, level: () => 0.02, low: 300, high: 1800, random });
}
function* paintCrackle(strip, random) {
  const list = [];
  for (let t = 0; t < 4.9; t += random() * 0.09) list.push({ at: t, level: random() ** 5 });
  yield* slowly.clicks(
    strip,
    [
      { pitch: 1500, decay: 0.0012, level: 1 },
      { pitch: 420, decay: 0.004, level: 0.5 },
    ],
    list,
  );
}
/** Radio telescopes hear a pulsar as a dry tick */
function* paintTick(strip) {
  yield* slowly.clicks(
    strip,
    [
      { pitch: 820, decay: 0.009, level: 1 },
      { pitch: 1900, decay: 0.004, level: 0.6 },
      { pitch: 190, decay: 0.02, level: 0.7 },
    ],
    [{ at: 0.001, level: 1 }],
  );
}
const ICE = { name: 'ice', seconds: 9, rate: DEEP, paint: paintIce };
const CRACKLE = { name: 'crackle', seconds: 5, rate: DEEP, paint: paintCrackle };
const TICK = { name: 'tick', seconds: 0.12, rate: DEEP, level: 0.3, paint: paintTick };

/**
 * The places that hum. level: how loud it is when you are right there. build: puts the sound together and sends it to a node. What rings
 * in it is given back, and near() keeps that in tune with the music
 * @type {Record<string, { level: number, build: (engine: Engine, to: AudioNode, shelf: Shelf) => void | Ringing[] }>}
 */
const HUMS = {
  ...NEBULAE_HUM,
  loop: LOOP_HUM,
  /** the lowest, slowest sound of all, with a voice in it that is none */
  blackhole: {
    level: 0.168,
    build({ random, noise, gain, filter, swing, play }, to) {
      for (const [pitch, level] of [
        [36.7, 0.7],
        [37.1, 0.7],
        [55.2, 0.42],
        [73.6, 0.3],
        [110.3, 0.14],
      ]) {
        const { frequency } = swing(pitch, gain(level, to), { type: 'triangle' });
        swing(0.05 + random() * 0.09, gain(pitch * 0.018, frequency));
      }
      // the voice, and an overtone of it, which is all that a phone can play
      for (const [pitch, q, level, speed] of [
        [190, 9, 2.2, 0.07],
        [540, 7, 1.35, 0.05],
      ]) {
        const moan = filter('bandpass', pitch, q, gain(level, to));
        swing(speed, gain(pitch * 0.32, moan.frequency));
        play(noise, { to: moan, loop: true, speed: 0.5 });
      }
    },
  },
  /** gas racing round a giant */
  wind: {
    level: 0.34,
    build({ noise, gain, filter, swing, play }, to) {
      for (const [pitch, q, level, speed] of [
        [260, 1.2, 1, 0.11],
        [640, 6, 0.7, 0.17],
        [1240, 11, 0.4, 0.07],
      ]) {
        const color = filter('bandpass', pitch, q, gain(level, to));
        swing(speed, gain(pitch * 0.42, color.frequency));
        play(noise, { to: color, loop: true, speed: 0.7 });
      }
    },
  },
  ice: {
    level: 0.23,
    build({ gain, play }, to, shelf) {
      play(shelf.take(ICE), { to: gain(1.4, to), loop: true });
    },
  },
  /** a star boils */
  star: {
    level: 0.28,
    build({ noise, gain, filter, play }, to, shelf) {
      play(noise, { to: filter('lowpass', 150, 0.8, gain(2.4, to)), loop: true, speed: 0.4 });
      play(shelf.take(CRACKLE), { to: gain(0.5, to), loop: true });
    },
  },
  /** a column of steam */
  geyser: {
    level: 0.21,
    build({ noise, gain, filter, swing, play }, to) {
      const steam = filter('bandpass', 1500, 0.5, gain(0.8, to));
      swing(0.9, gain(260, steam.frequency));
      play(noise, { to: steam, loop: true });
      play(noise, { to: filter('lowpass', 130, 0.9, gain(1.9, to)), loop: true, speed: 0.6 });
    },
  },
  /** a throat full of lava, and the stones that fall round it */
  volcano: {
    level: 0.25,
    build({ noise, gain, filter, swing, play }, to, shelf) {
      const throat = filter('lowpass', 95, 2.2, gain(3.2, to));
      swing(0.33, gain(28, throat.frequency));
      play(noise, { to: throat, loop: true, speed: 0.45 });
      play(noise, { to: filter('bandpass', 520, 0.6, gain(0.5, to)), loop: true, speed: 0.7 });
      play(shelf.take(CRACKLE), { to: gain(0.6, to), loop: true, speed: 0.7 });
    },
  },
  /** wind that runs round and round */
  whirl: {
    level: 0.24,
    build({ noise, gain, filter, swing, play }, to) {
      const round = gain(0.75, to);
      swing(0.42, gain(0.35, round.gain));
      const wind = filter('bandpass', 420, 2.6, gain(1.6, round));
      swing(0.42, gain(170, wind.frequency));
      play(noise, { to: wind, loop: true, speed: 0.8 });
      play(noise, { to: filter('highpass', 3800, 0.5, gain(0.12, round)), loop: true });
    },
  },
  /** light that rings like glass */
  sparks: {
    level: 0.16,
    build: (engine, to) =>
      ringing(engine, to, 0.13, [
        [74, 5.3],
        [81, 7.1],
        [86, 8.9],
        [93, 11.3],
      ]),
  },
  /** the thin singing of a spinning magnet */
  pulsar: {
    level: 0.1,
    build: (engine, to) =>
      ringing(engine, to, 0.12, [
        [72, 0.71],
        [79, 1.07],
        [84, 1.43],
      ]),
  },
};

/**
 * @param {Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 * @param {Shelf} shelf
 * @param {() => import('../music.js').Music} currentMusic
 */
export function createPlaces(engine, { ping }, shelf, currentMusic) {
  const { context, random, gain, panner, play, hiss, out } = engine;
  shelf.expect(ICE, CRACKLE, TICK);
  // each is built when you first come near and runs quietly from then on
  const places = new Map();
  const build = (kind) => {
    const side = panner(0, gain(1, out.effects.water, gain(0.3, out.effects.reverb)));
    const level = gain(0, side);
    const rings = HUMS[kind].build(engine, level, shelf) || [];
    return { level: level.gain, pan: side.pan, rings, goal: 0, heard: 0 };
  };

  return {
    /** a place that hums, by its name in HUMS. closeness 0..1. Call it in every frame, it fades by itself when you stop */
    near(kind, closeness, pan = 0) {
      if (!HUMS[kind]) return;
      if (!places.has(kind)) {
        if (closeness < 0.02) return;
        places.set(kind, build(kind));
      }
      const place = places.get(kind);
      place.goal = clamp(closeness) ** 1.6 * HUMS[kind].level;
      place.heard = context.currentTime;
      place.pan.setTargetAtTime(clamp(pan, -0.8, 0.8), context.currentTime, 0.2);
      for (const { note, pitch } of place.rings) pitch.setTargetAtTime(hertz(currentMusic().tuned(note)), context.currentTime, 0.2);
    },
    tick() {
      const now = context.currentTime;
      for (const place of places.values()) place.level.setTargetAtTime(now - place.heard > 0.4 ? 0 : place.goal, now, 0.25);
    },
    /** One flash of a pulsar */
    pulsar(closeness = 1) {
      play(shelf.take(TICK), { to: gain(0.35 * clamp(closeness) ** 1.5, out.effects.clear, gain(0.8, out.effects.reverb)) });
    },
    /** a comet passes, pan: from -1 to 1 where it comes from */
    comet(pan = -0.8) {
      const at = context.currentTime;
      const place = panner(pan, out.effects.clear);
      place.connect(gain(0.5, out.effects.reverb));
      place.pan.setValueAtTime(pan, at);
      place.pan.linearRampToValueAtTime(-pan, at + 2.6);
      hiss({
        at,
        shape: [
          [1.1, 0.3],
          [1.5, 0.22],
          [3, 0],
        ],
        pitch: 420,
        q: 0.8,
        to: place,
        sweep: [
          [1.2, 1500],
          [3, 230],
        ],
      });
      for (let i = 0; i < 9; i++)
        ping({
          at: at + 0.5 + i * 0.16,
          note: 92 + floor(random() * 12),
          seconds: 0.3,
          level: 0.022 * random.span(0.4, 1),
          to: [place],
        });
    },
  };
}
