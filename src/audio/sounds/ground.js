// Bodies on a ground: sand that hisses, snow that crunches, crystals that ring, metal that grinds, ice that creaks and breaks, a thump when somebody lands, and
// the low hum of an animal that rolls about and likes it.
import { clamp, exp, lerp, max, min, PI, sin, TAU } from '../../core/math.js';
import { DEEP, falling, rush, slowly, wander } from '../synth.js';

/* ---------- what is drawn over a ground sounds like one of these, round and round ---------- */

/** loose grains: a hiss that never stays the same, and here and there a single one */
function* paintGrit(strip, random) {
  const seconds = strip.samples.length / strip.rate;
  const swell = wander(random, seconds, 3.5);
  yield* slowly.rush(strip, { seconds, level: (u) => 0.5 + 0.3 * swell(u), low: 420, high: (u) => 4200 + 1500 * swell(1 - u), random });
  const list = [];
  for (let t = 0; t < seconds - 0.02; t += random() * 0.0032) list.push({ at: t, level: 0.5 * random() ** 4 });
  const grain = [
    { pitch: 3700, decay: 0.0006, level: 1 },
    { pitch: 1700, decay: 0.0012, level: 0.5 },
  ];
  yield* slowly.clicks(strip, grain, list);
}
/** crusts that give way, one little burst after the other */
function* paintCrunch(strip, random) {
  const seconds = strip.samples.length / strip.rate;
  yield* slowly.rush(strip, { seconds, level: () => 0.07, low: 300, high: 2600, random });
  for (let t = 0; t < seconds - 0.12; t += random.span(0.022, 0.075)) {
    const loud = random.span(0.2, 1) ** 1.6;
    const low = random.span(260, 900);
    rush(strip, {
      at: t,
      seconds: random.span(0.03, 0.085),
      level: (u) => loud * min(1, u * 9) * (1 - u) ** 2,
      low,
      high: low * 3.4,
      random,
    });
    yield;
  }
}
/** hard and smooth: a thin breath, and high notes that slide away from the skin */
function* paintGlide(strip, random) {
  const seconds = strip.samples.length / strip.rate;
  const swell = wander(random, seconds, 1.4);
  yield* slowly.rush(strip, { seconds, level: (u) => 0.16 + 0.09 * swell(u), low: 2400, high: 7200, random });
  for (let t = 0.05; t < seconds - 0.5; t += random.span(0.12, 0.5)) {
    const from = random.span(1400, 3600);
    const loud = 0.16 * random.span(0.2, 1) ** 2;
    const long = random.span(0.12, 0.4);
    yield* slowly.tone(strip, {
      ...{ at: t, seconds: long, overtones: [1, 0.2] },
      pitch: (u) => from * (1 + 0.35 * u),
      level: (u) => loud * sin(PI * u) ** 2,
    });
    yield;
  }
}
/** skin on metal: it sticks and slips, and the plate rings with it */
function* paintGrind(strip, random) {
  const seconds = strip.samples.length / strip.rate;
  const swell = wander(random, seconds, 2.2);
  const plate = [
    { pitch: 312, decay: 0.016, level: 0.8 },
    { pitch: 743, decay: 0.012, level: 0.7 },
    { pitch: 1287, decay: 0.009, level: 0.6 },
    { pitch: 2310, decay: 0.006, level: 0.4 },
    { pitch: 3920, decay: 0.004, level: 0.3 },
  ];
  yield* slowly.pulses(strip, {
    seconds,
    pulseRate: (u) => 74 + 26 * swell(u),
    level: (u) => 0.3 + 0.2 * swell(1 - u),
    body: plate,
    jitter: 0.42,
    shimmer: 0.7,
    random,
  });
  yield* slowly.rush(strip, { seconds, level: (u) => 0.12 + 0.06 * swell(u), low: 1500, high: 6800, random });
}
/** leaves and twigs: many soft strokes over each other */
function* paintRustle(strip, random) {
  const seconds = strip.samples.length / strip.rate;
  for (let t = 0; t < seconds; t += random.span(0.015, 0.06)) {
    const loud = 0.6 * random.span(0.2, 1) ** 2;
    const low = random.span(1300, 3800);
    const long = random.span(0.06, 0.2);
    /** paints it from one moment of the stroke to another */
    const stroke = (at, from, to) =>
      rush(strip, {
        at,
        seconds: to - from,
        level: (u) => loud * max(0, sin((PI * lerp(from, to, u)) / long)) ** 1.5,
        low,
        high: low * 2.2,
        random,
      });
    const fits = min(long, seconds - t);
    stroke(t, 0, fits);
    if (fits < long) stroke(0, fits, long); // the loop goes round, and without this all leaves would be silent for a moment there
    yield;
  }
}
/** a big animal that hums to itself: a tone so low that one hears its single beats */
function* paintPurr(strip, random) {
  const seconds = strip.samples.length / strip.rate;
  const drift = wander(random, seconds, 0.7);
  const breath = (u) => 0.55 + 0.45 * sin(TAU * u * 2 - PI / 2);
  yield* slowly.tone(strip, {
    seconds,
    pitch: (u) => 66 + 9 * drift(u),
    level: (u) => breath(u) * (0.72 + 0.28 * sin(TAU * u * seconds * 19)),
    overtones: falling(7, 1.25),
  });
  yield* slowly.rush(strip, { seconds, level: (u) => 0.05 * breath(u), low: 120, high: 520, random });
}
/** round and round for so many seconds */
const loopOf = (name, paint) => ({ name: `ground ${name}`, seconds: 5.5, rate: DEEP, level: 0.25, paint });
const LOOPS = {
  grit: loopOf('grit', paintGrit),
  crunch: loopOf('crunch', paintCrunch),
  glide: loopOf('glide', paintGlide),
  grind: loopOf('grind', paintGrind),
  rustle: loopOf('rustle', paintRustle),
  purr: loopOf('purr', paintPurr),
};

/**
 * How each ground sounds. loop: one of LOOPS, pitch: the middle of what is heard of it, in Hz, q: how narrow, loud: how loud, body: how much of it comes through
 * the bones, rings: how many glassy notes a second, thump: how bright the landing is, in Hz
 * @type {Record<import('../../world/surfaces.js').Stuff, { loop: keyof typeof LOOPS, pitch: number, q?: number, loud: number, body: number, rings?: number,
 *   thump: number }>}
 */
const GROUNDS = {
  sand: { loop: 'grit', pitch: 2100, loud: 0.16, body: 0.45, thump: 900 },
  dust: { loop: 'grit', pitch: 640, loud: 0.15, body: 0.8, thump: 320 }, // where there is no air only the bones hear it
  ash: { loop: 'grit', pitch: 1050, loud: 0.16, body: 0.6, thump: 520 },
  earth: { loop: 'grit', pitch: 800, loud: 0.17, body: 0.8, thump: 420 },
  salt: { loop: 'crunch', pitch: 2700, loud: 0.21, body: 0.35, thump: 1900 },
  snow: { loop: 'crunch', pitch: 1150, loud: 0.25, body: 0.4, thump: 700 },
  leaves: { loop: 'rustle', pitch: 2900, loud: 0.18, body: 0.3, thump: 1500 },
  ice: { loop: 'glide', pitch: 3400, loud: 0.13, body: 0.3, thump: 1700 },
  crystal: { loop: 'glide', pitch: 4300, loud: 0.112, body: 0.25, rings: 5, thump: 2600 },
  metal: { loop: 'grind', pitch: 1500, loud: 0.16, body: 0.35, thump: 1200 },
  water: { loop: 'rustle', pitch: 1300, loud: 0.18, body: 0.3, thump: 1400 },
  gas: { loop: 'glide', pitch: 700, loud: 0.18, body: 0.2, thump: 300 },
  fire: { loop: 'rustle', pitch: 760, loud: 0.21, body: 0.7, thump: 260 }, // glowing gas sprays like water, only deeper
};
const HUM = { loud: 0.12, pitch: 420 }; // the purr of whoever rolls about
const BONES = { pitch: 150, loud: 0.19 };
const SLOW = 0.09; // about how many seconds a change takes
const ROUGH = 1; // of a landing, see thud() in engine/bursts.js

/* ---------- ice ---------- */

/** see hiss() in engine/bursts.js @typedef {{ shape: [number, number][], type?: BiquadFilterType, pitch: number, q: number, sweep: [number, number][] }} Rush */
/** the slabs @type {Rush} */
const BREAKS = {
  ...{ type: 'lowpass', pitch: 7000, q: 0.4, sweep: [[0.8, 420]] },
  shape: [
    [0.006, 0.17],
    [0.16, 0.1],
    [1.1, 0],
  ],
};
/** and the water that comes up between them @type {Rush} */
const GUSHES = {
  ...{ pitch: 900, q: 0.5 },
  shape: [
    [0.3, 0.1],
    [1, 0.06],
    [2.4, 0],
  ],
  sweep: [
    [0.6, 2600],
    [2.2, 700],
  ],
};

/** a crack that runs away through a sheet of ice. The high notes are the fastest, so it falls */
function* paintCrack(strip, random, deep) {
  const seconds = deep ? 0.9 : 0.34;
  yield* slowly.tone(strip, {
    seconds,
    pitch: (u) => (deep ? 90 : 240) + (deep ? 2200 : 4600) * exp(-u * (deep ? 11 : 8)),
    level: (u) => (1 - u) ** 2.4 * min(1, u * 80),
    overtones: [1, 0.35, 0.18, 0.08],
  });
  rush(strip, { seconds: 0.05, level: (u) => 0.8 * (1 - u) ** 3, low: 900, high: 9000, random });
}
/** a sheet under load: it gives way in little jerks that come slower and slower */
function* paintCreak(strip, random) {
  const seconds = strip.samples.length / strip.rate;
  yield* slowly.pulses(strip, {
    seconds,
    pulseRate: (u) => 120 * exp(-u * 1.9) + 9,
    level: (u) => sin(PI * min(1, u * 1.1)) ** 0.7 * (1 - u * 0.4),
    body: [
      { pitch: 196, decay: 0.02, level: 1 },
      { pitch: 447, decay: 0.014, level: 0.8 },
      { pitch: 918, decay: 0.008, level: 0.5 },
      { pitch: 2140, decay: 0.003, level: 0.3 },
    ],
    jitter: 0.3,
    shimmer: 0.6,
    random,
  });
}
const iceOf = (name, seconds, paint) => ({ name: `ice ${name}`, seconds, rate: DEEP, level: 0.22, paint });
const CRACKS = [0, 1, 2].map((i) => iceOf(`crack ${i}`, 0.36, (strip, random) => paintCrack(strip, random, false)));
const CREAK = iceOf('creak', 0.8, paintCreak);
const ROLLS_AWAY = iceOf('deep', 0.95, (strip, random) => paintCrack(strip, random, true));

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./tones.js').createTones>} tones
 * @param {import('./shelf.js').Shelf} shelf
 * @param {() => import('../music.js').Music} currentMusic
 */
export function createGround(engine, { wet, ping, bubbles }, shelf, currentMusic) {
  const { context, random, gain, filter, panner, play, whileAsked, hiss, thud, out } = engine;
  const strips = new Map(); // the loops that have been needed so far. They run on silently
  let ringAt = 0; // when the next crystal may ring
  shelf.expect(...Object.values(LOOPS), ...CRACKS, CREAK, ROLLS_AWAY);

  function loopFor(name) {
    if (!strips.has(name)) {
      const level = gain(0, ...wet);
      const colour = filter(name === 'purr' ? 'lowpass' : 'bandpass', 1000, 0.5, level);
      const source = play(shelf.take(LOOPS[name]), { to: colour, loop: true });
      // the same rubbing as the bones hear it
      const bones = gain(0, out.effects.clear);
      const deep = filter('lowpass', BONES.pitch, 0.6, bones);
      source.connect(deep);
      strips.set(name, { level: level.gain, bones: bones.gain, colour: colour.frequency, speed: source.playbackRate });
    }
    return strips.get(name);
  }
  /** glassy notes that fit the music */
  function ring(strength, size) {
    const now = context.currentTime;
    if (now < ringAt) return;
    ringAt = now + random.span(0.4, 1.6) / (GROUNDS.crystal.rings * (0.3 + strength));
    const note = currentMusic().sweet(random.pick([5, 6, 7, 8, 9, 10, 12])) + (size < 0.5 ? 12 : 0);
    const level = 0.015 * strength * random.span(0.35, 1);
    ping({ at: now + 0.01, note, seconds: random.span(0.5, 1.3), level });
    ping({ at: now + 0.01, note: note + 17.6, seconds: 0.35, level: level * 0.4 }); // glass is a little out of tune with itself
  }
  /** where the ice is heard: to one side, and how much of it comes back from afar */
  const aside = (pan, echo) => panner(clamp(pan, -0.8, 0.8), gain(1, out.effects.clear, gain(echo, out.effects.reverb)));

  return {
    /**
     * A body slides over a ground. Call it in every frame, it falls silent by itself when you stop. strength: 0 to 1, pace: 1 is the usual speed, size: 1 is a
     * humpback, rub: 0 to 1, how much it rolls about
     * @param {import('../../world/surfaces.js').Stuff} stuff
     * @param {{ strength: number, pace?: number, size?: number, rub?: number }} how
     */
    scrape(stuff, { strength, pace = 1, size = 1, rub = 0 }) {
      const { loop, pitch, loud, body, rings } = GROUNDS[stuff];
      const { level, bones, colour, speed } = loopFor(loop);
      const now = context.currentTime;
      const quick = clamp(pace, 0, 2.5);
      const small = clamp(size, 0.15, 1.6) ** -0.28;
      const much = clamp(strength) * (0.18 + 0.62 * quick ** 0.7);
      whileAsked(level, loud * much, SLOW);
      whileAsked(bones, BONES.loud * body * much * (1 + 0.8 * rub), SLOW);
      colour.setTargetAtTime(pitch * small * (0.7 + 0.32 * quick) * (1 - 0.3 * rub), now, SLOW);
      speed.setTargetAtTime(small * (0.74 + 0.24 * quick) * (1 - 0.18 * rub), now, SLOW);
      if (rings && much > 0.1) ring(clamp(much * 1.4), size);
      if (rub < 0.05) return;
      const purr = loopFor('purr');
      whileAsked(purr.level, HUM.loud * rub * clamp(strength), 0.35);
      purr.colour.setTargetAtTime(HUM.pitch * small, now, 0.2);
      purr.speed.setTargetAtTime(small ** 1.6, now, 0.2);
    },
    /** somebody lands. power: 0 to 1 @param {import('../../world/surfaces.js').Stuff} stuff */
    land(stuff, power, size = 1) {
      const { thump } = GROUNDS[stuff];
      const at = context.currentTime;
      const small = clamp(size, 0.15, 1.6) ** -0.35;
      const loud = 0.11 + 0.31 * clamp(power);
      thud({
        at,
        high: 104 * small,
        low: 32 * small,
        seconds: (0.35 + 0.4 * power) / small ** 0.5,
        level: loud * 0.99,
        to: wet,
        rough: ROUGH,
      });
      hiss({
        at,
        shape: [
          [0.008, loud * 0.42],
          [0.09, loud * 0.2],
          [0.3 + 0.5 * power, 0],
        ],
        pitch: thump * small,
        q: 0.6,
        to: wet,
        sweep: [[0.3 + 0.4 * power, thump * small * 0.5]],
      });
      if (stuff === 'metal')
        for (const [i, note] of [47, 58.3, 66.1, 74.6].entries())
          ping({ at: at + 0.004, note, seconds: 1.6 - i * 0.3, level: (0.09 * loud) / (1 + i * 0.4), type: 'triangle' });
      if (stuff === 'crystal')
        for (let i = 0; i < 6; i++)
          ping({
            at: at + i * 0.045 * random.span(0.6, 1.4),
            note: currentMusic().sweet(6 + i),
            seconds: 1.2,
            level: 0.04 * loud * random.span(0.5, 1),
          });
    },
    /** ice gives way a little. power: 0 to 1, pan: -1 to 1, where the crack runs */
    crack(power, pan = 0) {
      const at = context.currentTime;
      const side = aside(pan, 0.6);
      const strong = clamp(power);
      play(shelf.take(random.pick(CRACKS)), { at, to: gain(0.05 + 0.33 * strong, side), speed: random.span(0.72, 1.3) });
      if (strong > 0.35 || random() < 0.35)
        play(shelf.take(CREAK), { at: at + 0.03, to: gain(0.04 + 0.27 * strong, side), speed: random.span(0.75, 1.25) });
    },
    /** it breaks open: a blow, slabs that split, water that comes up, and one deep crack that rolls away over the whole shell. size: 1 is a humpback */
    shatter(size = 1) {
      const at = context.currentTime;
      const small = clamp(size, 0.15, 1.6) ** -0.3;
      thud({ at, high: 150 * small, low: 24 * small, seconds: 1.7, level: 0.27, to: wet });
      hiss({ at, ...BREAKS, to: wet });
      for (let i = 0; i < 7; i++)
        play(shelf.take(CRACKS[i % 3]), {
          at: at + 0.02 + i * 0.06 * random.span(0.5, 1.5),
          to: gain(random.span(0.06, 0.17), aside(random.span(-0.7, 0.7), 0.4)),
          speed: random.span(0.5, 1.2),
        });
      hiss({ at: at + 0.12, ...GUSHES, to: wet });
      bubbles(at + 0.5, 12, 1.6, 0.027);
      const far = panner(0, gain(0.55, out.effects.water, gain(0.9, out.effects.reverb)));
      far.pan.setValueAtTime(0, at);
      far.pan.linearRampToValueAtTime(random() < 0.5 ? -0.8 : 0.8, at + 3.6);
      thud({ at: at + 0.35, high: 74, low: 26, seconds: 3.2, level: 0.3, to: far });
      for (let i = 0; i < 6; i++)
        play(shelf.take(ROLLS_AWAY), {
          at: at + 0.5 + i * 0.42 * random.span(0.8, 1.2),
          to: gain(0.3 * 0.72 ** i, far),
          speed: random.span(0.6, 0.9),
        });
    },
  };
}
