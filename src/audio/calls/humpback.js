// The voice of the humpback whale: a long song made of words, calls that end in a sweep upward, grunts, and whispers between mother and calf.
import { ease, sin } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { createStrip, DEEP, pulses, resonate } from '../synth.js';
import { glide, steady, swell } from './curves.js';
import { mixSeed } from './individual.js';
import { larynx } from './larynx.js';

/** the hollow spaces of the body. bright: how much of the high ones is heard */
const throat = (size, bright = 1) => [
  { pitch: 118 * size, q: 2.2, level: 1.0 },
  { pitch: 335 * size, q: 3.4, level: 1.1 * bright },
  { pitch: 760 * size, q: 4.5, level: 0.8 * bright },
  { pitch: 1480 * size, q: 5, level: 0.5 * bright },
  { pitch: 2750 * size, q: 5, level: 0.28 * bright },
];

/* ---------- the song ---------- */

// The words. h is the size of the voice (1 is an average adult), r random numbers that belong to this word.
// Words with a pitch are sung with the larynx, words with folds are a low rattle in a body that rings at so many Hz
const WORDS = {
  moan: (r, h) => ({
    seconds: r.span(1.3, 2.4),
    pitch: glide(
      [0, 0.25, 0.7, 1],
      [150, 195, 170, 118].map((x) => x * h * r.span(0.94, 1.06)),
    ),
    level: swell(0.16, 0.3),
    slope: 1.1,
    creak: 0.14,
  }),
  groan: (r, h) => ({
    seconds: r.span(1.6, 2.6),
    pitch: glide(
      [0, 0.4, 1],
      [78, 98, 66].map((x) => x * h),
    ),
    level: swell(0.12, 0.25),
    slope: 0.95,
    creak: 0.5,
    beats: 23,
  }),
  cry: (r, h) => {
    const top = r.span(520, 760) * h;
    return {
      seconds: r.span(0.9, 1.8),
      pitch: glide([0, 0.35, 0.65, 1], [top * 0.55, top, top * 0.92, top * r.span(0.5, 0.75)]),
      level: swell(0.14, 0.32),
      slope: 1.45,
      creak: 0.04,
    };
  },
  upsweep: (r, h) => ({
    seconds: r.span(0.38, 0.62),
    pitch: glide(
      [0, 0.5, 1],
      [105, 190, r.span(480, 720)].map((x) => x * h),
    ),
    level: swell(0.35, 0.1),
    slope: 1.05,
    creak: 0.12,
  }),
  chirp: (r, h) => ({
    seconds: r.span(0.16, 0.28),
    pitch: glide(
      [0, 0.6, 1],
      [820, 1500, r.span(1900, 2700)].map((x) => x * h),
    ),
    level: swell(0.25, 0.35),
    slope: 1.8,
    creak: 0,
    air: 0.02,
  }),
  squeal: (r, h) => ({
    seconds: r.span(0.5, 1.0),
    pitch: glide(
      [0, 0.3, 0.6, 1],
      [1250, r.span(2300, 3300), 2500, 1500].map((x) => x * h),
    ),
    level: swell(0.2, 0.4),
    slope: 1.6,
    creak: 0.05,
    air: 0.03,
  }),
  bark: (r, h) => ({
    seconds: r.span(0.26, 0.4),
    pitch: glide(
      [0, 0.3, 1],
      [210, 285, 165].map((x) => x * h),
    ),
    level: swell(0.08, 0.6),
    slope: 0.8,
    creak: 0.35,
    beats: 41,
  }),
  growl: (r, h) => ({
    seconds: r.span(1.1, 1.8),
    folds: glide(
      [0, 0.5, 1],
      [38, r.span(55, 72), 44].map((x) => x * h),
    ),
    level: swell(0.15, 0.3),
    body: 150 * h,
  }),
  purr: (r, h) => ({
    seconds: r.span(1.3, 2.2),
    folds: glide([0, 1], [r.span(13, 17), r.span(19, 27)]),
    level: swell(0.2, 0.25),
    body: 105 * h,
  }),
};
const THEMES = [
  ['moan', 'moan', 'cry', 'chirp', 'chirp'],
  ['groan', 'upsweep', 'upsweep', 'cry', 'moan'],
  ['purr', 'squeal', 'squeal', 'cry'],
  ['growl', 'bark', 'bark', 'moan', 'upsweep'],
  ['cry', 'cry', 'squeal', 'chirp', 'chirp', 'groan'],
];
const PHRASES_PER_THEME = 3;

/** the low rattle of folds that open one by one */
const rattle = (strip, { seconds, folds, level, body, random }) =>
  pulses(strip, {
    seconds,
    pulseRate: folds,
    level,
    jitter: 0.035,
    body: [
      { pitch: body, decay: 0.016, level: 1 },
      { pitch: body * 2.3, decay: 0.009, level: 0.75 },
      { pitch: body * 5.1, decay: 0.0045, level: 0.45 },
      { pitch: body * 9.4, decay: 0.002, level: 0.22 },
    ],
    random,
  });

/** All males of one sea sing the same song and change it slowly together, so the words depend on the sea, only the voice on the animal */
function song(who, turn, sea) {
  // every sea begins with another theme
  const themes = THEMES.map((_, i) => THEMES[(i + sea) % THEMES.length]);
  let n = turn % (themes.flat().length * PHRASES_PER_THEME);
  let theme = 0;
  while (n >= themes[theme].length * PHRASES_PER_THEME) n -= themes[theme++].length * PHRASES_PER_THEME;
  const words = themes[theme];
  const place = n % words.length;
  const word = WORDS[words[place]](createRandom(mixSeed(sea, theme, place)), who.pitch);
  const strip = createStrip(word.seconds, DEEP);
  const random = who.random(turn);
  if (word.folds) rattle(strip, { ...word, random });
  else larynx(strip, { ...word, random });
  resonate(strip, throat(who.size), 0.12);
  const last = place === words.length - 1;
  return { strip, pause: last ? random.span(1.1, 1.7) : random.span(0.22, 0.6) };
}

/* ---------- calls ---------- */

/** Wop: a creak that ends in a quick sweep upward. 1.1 s, strongest near 110 Hz (Stimpert et al. 2011) */
function wop(who, turn) {
  const seconds = 1.1 / who.haste;
  const strip = createStrip(seconds, DEEP);
  const random = who.random(turn);
  const top = random.span(175, 250) * who.pitch;
  const young = who.calf ? 1.5 : 1;
  const grow = (u) => (0.35 + 0.65 * ease(u / 0.8)) * ease(u / 0.06) * ease((1 - u) / 0.07);
  pulses(strip, {
    seconds,
    pulseRate: glide(
      [0, 0.6, 0.82, 1],
      [36, 46, 88, top].map((x) => x * young),
    ),
    level: (u) => grow(u) * (1 - 0.5 * ease((u - 0.7) / 0.3)),
    body: (u) => [
      { pitch: 108 * who.pitch, decay: 0.02, level: 1 },
      { pitch: (215 + 260 * u * u) * who.pitch, decay: 0.011, level: 0.8 },
      { pitch: (520 + 420 * u * u) * who.pitch, decay: 0.006, level: 0.42 },
      { pitch: 1250 * who.pitch, decay: 0.003, level: 0.16 },
    ],
    jitter: 0.03,
    random,
  });
  larynx(strip, {
    at: seconds * 0.62,
    seconds: seconds * 0.37,
    pitch: glide(
      [0, 0.5, 1],
      [62, 110, top].map((x) => x * young),
    ),
    level: (u) => 0.5 * ease(u / 0.6) * ease((1 - u) / 0.15),
    slope: 1.0,
    creak: 0.2,
    random,
  });
  resonate(strip, throat(who.size, 0.7), 0.5);
  return { strip, pause: 0.9 };
}

/** Grunts: 0.27 s, strongest near 376 Hz, about four in a row at 1.8 a second */
function grunts(who, turn, count) {
  const random = who.random(turn);
  const every = 0.55 / who.haste;
  const strip = createStrip(every * (count - 1) + 0.36, DEEP);
  for (let i = 0; i < count; i++) {
    const tune = who.pitch * (1 + 0.07 * sin(i * 2.1)) * random.span(0.96, 1.04);
    const body = [
      { pitch: 376 * tune, decay: 0.0085, level: 1 },
      { pitch: 188 * tune, decay: 0.013, level: 0.5 },
      { pitch: 770 * tune, decay: 0.004, level: 0.35 },
      { pitch: 1500 * tune, decay: 0.002, level: 0.12 },
    ];
    pulses(strip, {
      at: i * every + random.span(0, 0.03),
      seconds: 0.27 / who.haste,
      pulseRate: glide([0, 0.3, 1], [70 * tune, 98 * tune, 52 * tune]),
      level: (u) => ease(u / 0.1) * (1 - u) ** 0.8,
      body,
      jitter: 0.05,
      random,
    });
  }
  return { strip, pause: 1 };
}

/* ---------- whispers ---------- */

/** like two balloons rubbing. Returns how long it takes */
function squeak(strip, at, who, random) {
  const base = random.span(480, 720) * (who.calf ? 1.35 : 1);
  const seconds = random.span(0.09, 0.2);
  const arc = swell(0.2, 0.4);
  larynx(strip, {
    at,
    seconds,
    pitch: glide([0, 0.4, 1], [base, base * random.span(1.2, 1.7), base * 1.1]),
    level: (u) => 0.6 * arc(u),
    slope: 1.3,
    creak: 0.7,
    beats: 95,
    air: 0.2,
    random,
  });
  return seconds;
}
function faintGrunt(strip, at, who, random) {
  const tune = who.pitch * random.span(0.9, 1.15);
  pulses(strip, {
    at,
    seconds: 0.13,
    pulseRate: steady(62 * tune),
    level: swell(0.15, 0.7),
    body: [
      { pitch: 240 * tune, decay: 0.01, level: 1 },
      { pitch: 520 * tune, decay: 0.005, level: 0.4 },
    ],
    random,
  });
}
/** Mother and calf whisper so that no orca hears them: faint grunts, and squeaks (Videsen et al. 2017) */
function whisper(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(1.5, DEEP);
  const count = who.calf ? 4 : 3;
  const squeaky = who.calf ? 0.65 : 0.25;
  let at = 0.02;
  for (let i = 0; i < count; i++) {
    if (random() < squeaky) at += squeak(strip, at, who, random) + random.span(0.06, 0.22);
    else {
      faintGrunt(strip, at, who, random);
      at += random.span(0.22, 0.4);
    }
  }
  return { strip, pause: 1.2, loud: 0.28 };
}

/** @type {import('../calls.js').SpeciesVoice} */
export const humpback = {
  level: 0.2,
  carry: 1.8,
  phrase: { parts: 5, each: 1.8 },
  kinds: {
    call: wop,
    answer: (who, turn) => (who.random(turn + 900)() < 0.5 ? grunts(who, turn, 4) : wop(who, turn)),
    song: (who, turn, { sea }) => song(who, turn, sea),
    // they do not echolocate, so they only grunt
    click: (who, turn) => grunts(who, turn, 2),
    buzz: (who, turn) => grunts(who, turn, 3),
    whisper,
  },
};
