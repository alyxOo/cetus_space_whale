// What each animal says, painted after recordings and studies of the real ones. Pure functions: same animal, same sound.
//
// Baleen whales sound with the larynx, whose U-shaped folds press on a cushion of fat: a creaking source in a large hollow throat.
// Toothed whales click with fat lips below the blowhole. In the head of a sperm whale each click bounces between two sacs of air, so it comes as a
// row of pulses. Fish have no voice, their sounds are those of a body moving water.
// Blue whales are played one to two octaves higher and dolphins a little lower than in nature, so that people and small speakers can hear them.
import { createRandom } from '../core/random.js';
import { clamp, cos, curve, ease, exp, floor, log, max, min, PI, sin, sqrt, TAU } from '../core/math.js';
import { clicks, createStrip, falling, finish, pulses, resonate, rush, tone, trim, wander } from './synth.js';

const LOW = 24000; // samples a second, enough for baleen whales
const HIGH = 44100;

/** a pitch that glides through the given values, evenly for the ear */
const glide = (xs, ys) => {
  const smooth = curve(xs, ys.map(log));
  return (u) => exp(smooth(u));
};
/** a pitch made of straight pieces, for voices that jump */
const pieces = (xs, ys) => (u) => {
  let i = 0;
  while (i < xs.length - 2 && u > xs[i + 1]) i++;
  return ys[i] * (ys[i + 1] / ys[i]) ** clamp((u - xs[i]) / (xs[i + 1] - xs[i]));
};
/** fades in over the first and out over the last part of the sound, both 0..1 */
const swell =
  (rise, fall, power = 1) =>
  (u) =>
    (ease(u / rise) * ease((1 - u) / fall)) ** power;
const steady = (x) => () => x;
const mixSeed = (...parts) => parts.reduce((a, b) => (Math.imul(a ^ floor(b), 0x9e3779b1) ^ (a >>> 13)) | 0, 0x1f83d9ab);

/* ---------- humpback ---------- */

const throat = (size, bright = 1) => [
  { pitch: 118 * size, q: 2.2, level: 1.0 },
  { pitch: 335 * size, q: 3.4, level: 1.1 * bright },
  { pitch: 760 * size, q: 4.5, level: 0.8 * bright },
  { pitch: 1480 * size, q: 5, level: 0.5 * bright },
  { pitch: 2750 * size, q: 5, level: 0.28 * bright },
];

/** folds of the larynx: a tone that can creak, with air behind it. creak 0..1, beats: how many creaks a second */
function larynx(strip, { at = 0, seconds, pitch, level, slope = 1.15, creak = 0.1, beats = 34, air = 0.05, random }) {
  const slow = wander(random, seconds, 7);
  const quick = wander(random, seconds, 38);
  const push = wander(random, seconds, 11);
  const alive = (u) => pitch(u) * (1 + 0.012 * slow(u) + 0.006 * quick(u));
  const shaped = (u) => level(u) * (1 + 0.16 * push(u)) * (1 - creak * (0.5 - 0.5 * cos(u * seconds * TAU * beats + 2 * slow(u))));
  tone(strip, { at, seconds, pitch: alive, level: shaped, overtones: falling(28, slope) });
  // half the pitch underneath, as folds do when they are pressed hard
  if (creak > 0.25)
    tone(strip, { at, seconds, pitch: (u) => alive(u) / 2, level: (u) => shaped(u) * creak * 0.8, overtones: falling(28, slope) });
  if (air) rush(strip, { at, seconds, level: (u) => level(u) * air, low: (u) => pitch(u) * 1.5, high: 2600, random });
}

// The words of the song. h is the size of the voice (1 is an average adult), r random numbers that belong to this word
const UNITS = {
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
    level: (u) => ease(u / 0.35) * ease((1 - u) / 0.1),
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

/** the low rattle of folds that open one by one */
const rattle = (strip, { at = 0, seconds, folds, level, body, random }) =>
  pulses(strip, {
    at,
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

const THEMES = [
  ['moan', 'moan', 'cry', 'chirp', 'chirp'],
  ['groan', 'upsweep', 'upsweep', 'cry', 'moan'],
  ['purr', 'squeal', 'squeal', 'cry'],
  ['growl', 'bark', 'bark', 'moan', 'upsweep'],
  ['cry', 'cry', 'squeal', 'chirp', 'chirp', 'groan'],
];
const PHRASES_PER_THEME = 3;

/** All males of one sea sing the same song and change it slowly together, so the words depend on the sea, only the voice on the animal */
function humpbackSong(who, turn, sea) {
  const lengths = THEMES.map((theme) => theme.length * PHRASES_PER_THEME);
  let n = turn % lengths.reduce((a, b) => a + b);
  let theme = 0;
  while (n >= lengths[theme]) n -= lengths[theme++];
  const words = THEMES[(theme + sea) % THEMES.length];
  const place = n % words.length;
  const unit = UNITS[words[place]](createRandom(mixSeed(sea, theme, place)), who.pitch);
  const last = place === words.length - 1;
  const strip = createStrip(unit.seconds, LOW);
  const random = who.random(turn);
  if (unit.folds) rattle(strip, { ...unit, random });
  else larynx(strip, { ...unit, random });
  resonate(strip, throat(who.size), 0.12);
  return { strip, pause: last ? random.span(1.1, 1.7) : random.span(0.22, 0.6) };
}

/** Wop: a creak that ends in a quick sweep upward. 1.1 s, strongest near 110 Hz (Stimpert et al. 2011) */
function wop(who, turn) {
  const seconds = 1.1 / who.haste;
  const strip = createStrip(seconds, LOW);
  const random = who.random(turn);
  const top = random.span(175, 250) * who.pitch;
  const grow = (u) => (0.35 + 0.65 * ease(u / 0.8)) * ease(u / 0.06) * ease((1 - u) / 0.07);
  pulses(strip, {
    seconds,
    pulseRate: glide(
      [0, 0.6, 0.82, 1],
      [36, 46, 88, top].map((x) => x * (who.calf ? 1.5 : 1)),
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
      [62, 110, top].map((x) => x * (who.calf ? 1.5 : 1)),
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
function grunts(who, turn, count = 4) {
  const random = who.random(turn);
  const every = 0.55 / who.haste;
  const strip = createStrip(every * (count - 1) + 0.36, LOW);
  for (let i = 0; i < count; i++) {
    const tune = who.pitch * (1 + 0.07 * sin(i * 2.1)) * random.span(0.96, 1.04);
    const body = [
      { pitch: 376 * tune, decay: 0.0085, level: 1 },
      { pitch: 188 * tune, decay: 0.013, level: 0.7 },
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

/** Mother and calf whisper so that no orca hears them: faint grunts, and squeaks like two balloons rubbing (Videsen et al. 2017) */
function humpbackWhisper(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(1.5, LOW);
  let at = 0.02;
  const count = who.calf ? 4 : 3;
  for (let i = 0; i < count; i++) {
    if (who.calf ? random() < 0.65 : random() < 0.25) {
      const base = random.span(480, 720) * (who.calf ? 1.35 : 1);
      const seconds = random.span(0.09, 0.2);
      larynx(strip, {
        at,
        seconds,
        pitch: glide([0, 0.4, 1], [base, base * random.span(1.2, 1.7), base * 1.1]),
        level: (u) => 0.6 * swell(0.2, 0.4)(u),
        slope: 1.3,
        creak: 0.7,
        beats: 95,
        air: 0.2,
        random,
      });
      at += seconds + random.span(0.06, 0.22);
    } else {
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
      at += random.span(0.22, 0.4);
    }
  }
  return { strip, pause: 1.2, loud: 0.28 };
}

/* ---------- blue whale ---------- */

const hall = (size) => [
  { pitch: 92 * size, q: 1.6, level: 1 },
  { pitch: 210 * size, q: 2.6, level: 0.9 },
  { pitch: 430 * size, q: 3.5, level: 0.55 },
];
/** the pulsed A call: energy near 90 Hz, broken into pulses, swelling and fading about once a second */
function blueA(who, turn) {
  const random = who.random(turn);
  const seconds = 5.2 / who.haste;
  const strip = createStrip(seconds, LOW);
  const k = who.pitch;
  pulses(strip, {
    seconds,
    pulseRate: steady(24 * k),
    level: (u) => swell(0.08, 0.12)(u) * (0.35 + 0.65 * (0.5 + 0.5 * sin(u * seconds * TAU * 1.45)) ** 1.3),
    body: [
      { pitch: 134 * k, decay: 0.035, level: 1 },
      { pitch: 268 * k, decay: 0.016, level: 0.42 },
      { pitch: 402 * k, decay: 0.009, level: 0.2 },
    ],
    jitter: 0.012,
    shimmer: 0.06,
    random,
  });
  return { strip, pause: 1.6 };
}
/** the B call: one long tone that sinks very slowly. In nature 15 to 20 s at 17 Hz with a strong third overtone at 48 Hz */
function blueB(who, turn) {
  const random = who.random(turn);
  const seconds = 5.8 / who.haste;
  const strip = createStrip(seconds, LOW);
  const start = 45 * who.pitch;
  const pitch = glide([0, 0.08, 0.35, 1], [start * 1.06, start, start * 0.985, start * 0.915]);
  const breath = wander(random, seconds, 2.5);
  const level = (u) => swell(0.1, 0.22)(u) * (0.9 + 0.1 * breath(u));
  tone(strip, { seconds, pitch, level, overtones: [0.3, 0.32, 1, 0.42, 0.55, 0.32, 0.36, 0.24, 0.22, 0.16, 0.14, 0.1, 0.09, 0.07] });
  rush(strip, { seconds, level: (u) => level(u) * 0.12, low: 60, high: 260, random });
  resonate(strip, hall(who.size), 0.45);
  return { strip, pause: 2.4 };
}
/** D calls: short sweeps down, 80 to 30 Hz in nature, exchanged by animals that feed */
function blueD(who, turn, count = 2, quiet = false) {
  const random = who.random(turn);
  const strip = createStrip(count * 1.75 + 0.3, LOW);
  for (let i = 0; i < count; i++) {
    const top = random.span(155, 185) * who.pitch;
    const seconds = random.span(1.25, 1.6) / who.haste;
    larynx(strip, {
      at: i * 1.75,
      seconds,
      pitch: glide([0, 0.2, 1], [top, top * 0.86, top * 0.38]),
      level: swell(0.12, 0.45),
      slope: 1.05,
      creak: 0.12,
      beats: 19,
      air: 0.06,
      random,
    });
  }
  resonate(strip, hall(who.size), 0.4);
  return { strip, pause: 1.4, loud: quiet ? 0.35 : 1 };
}

/* ---------- toothed whales: clicks ---------- */

/** One click, as a list of ringing hollows. gap: seconds between the echoes inside the head (sperm whales), 0 for none */
const spermClick = (who, dull = 1) => [
  { pitch: 2900 * dull * who.pitch, decay: 0.00085, level: 1 },
  { pitch: 6800 * dull * who.pitch, decay: 0.0004, level: 0.7 },
  { pitch: 1150 * who.pitch, decay: 0.0018, level: 0.7 },
  { pitch: 430 * who.pitch, decay: 0.005, level: 0.4 },
];
const smallClick = (who, pitch) => [
  { pitch: pitch * who.pitch, decay: 0.00028, level: 1 },
  { pitch: pitch * 1.9 * who.pitch, decay: 0.00016, level: 0.6 },
  { pitch: pitch * 0.32 * who.pitch, decay: 0.0011, level: 0.45 },
];
const echoing = (gap, list) =>
  list.flatMap(({ at, level }) => [1, 0.5, 0.24, 0.1].map((k, i) => ({ at: at + i * gap, level: level * k * (i % 2 ? -1 : 1) })));

/** a row of clicks that speeds up or slows down */
function train(who, turn, { seconds, from, to, body, level = swell(0.1, 0.12), power = 1.6 }) {
  const random = who.random(turn);
  const strip = createStrip(seconds + 0.03, HIGH);
  pulses(strip, { seconds, pulseRate: (u) => from * (to / from) ** (u ** power), level, body, jitter: 0.03, shimmer: 0.15, random });
  return strip;
}

/* ---------- sperm whale ---------- */

// codas: when each click comes, in seconds. Clans know each other by them
const CODAS = [
  [0, 0.3, 0.6, 0.71, 0.82], // 1+1+3, the most common one in the eastern Caribbean
  [0, 0.21, 0.42, 0.63, 0.84], // five regular ones
  [0, 0.27, 0.54, 0.81],
  [0, 0.17, 0.48, 0.58, 0.68],
  [0, 0.15, 0.3, 0.45, 0.6, 0.75],
  [0, 0.12, 0.25, 0.4, 0.58, 0.8, 1.06],
];
const codaOf = (seed) => CODAS[floor(createRandom(mixSeed(seed, 5))() * 3.4) % CODAS.length];
function coda(who, turn, beat, tempo = 1) {
  const random = who.random(turn);
  const stretch = tempo * random.span(0.94, 1.07) * (who.calf ? random.span(0.85, 1.2) : 1); // they play with the time, like musicians
  const list = beat.map((at, i) => ({
    at: 0.004 + at * stretch + random.span(-0.004, 0.004) * (who.calf ? 5 : 1),
    level: 0.8 + 0.2 * sin(i * 1.7 + 1),
  }));
  const strip = createStrip(list.at(-1).at + 0.09, HIGH);
  clicks(strip, spermClick(who), echoing(who.gap, list));
  return { strip, pause: random.span(1.6, 2.6), body: 'click' };
}
function slowClicks(who, turn, count, every) {
  const random = who.random(turn);
  const strip = createStrip(count * every + 0.1, HIGH);
  const list = Array.from({ length: count }, (_, i) => ({ at: 0.004 + i * every * random.span(0.97, 1.03), level: 1 }));
  clicks(strip, spermClick(who, 0.8), echoing(who.gap, list));
  return { strip, pause: every, body: 'click' };
}

/* ---------- orca ---------- */

/** The calls of a pod, the same for all its members: rows of short pieces that jump in pitch, often with a second, high voice on top */
const dialects = new Map();
function dialectOf(pod) {
  if (dialects.has(pod)) return dialects.get(pod);
  const r = createRandom(mixSeed(pod, 77));
  const calls = Array.from({ length: 5 }, () => {
    const parts = floor(r.span(2, 4.6));
    const xs = [0];
    const low = [r.span(420, 900)];
    for (let i = 0; i < parts; i++) {
      const long = r.span(0.12, 0.42);
      const start = clamp(low.at(-1) * r.pick([0.62, 0.8, 1.3, 1.65, 1.9]), 330, 1750);
      const end = clamp(start * r.span(0.72, 1.5), 330, 1900);
      const from = xs.at(-1) + 0.022; // the jump itself
      xs.push(from, from + long);
      low.push(start, end);
    }
    const seconds = xs.at(-1);
    const top = r.span(3300, 6200);
    return {
      seconds,
      low: pieces(
        xs.map((x) => x / seconds),
        low,
      ),
      high: r() < 0.7 ? glide([0, 0.45, 1], [top, top * r.span(0.8, 1.35), top * r.span(0.7, 1.2)]) : null,
      grain: r.span(0.1, 0.6),
      buzz: r.span(60, 130),
    };
  });
  dialects.set(pod, calls);
  return calls;
}
function orcaCall(who, turn, call) {
  const random = who.random(turn);
  const seconds = (call.seconds * random.span(0.94, 1.08)) / who.haste;
  const strip = createStrip(seconds + 0.02, HIGH);
  const tune = who.pitch * random.span(0.98, 1.02);
  const level = (u) => ease(u / 0.05) * ease((1 - u) / 0.12) * (0.8 + 0.2 * sin(u * 9 + turn));
  const restless = wander(random, seconds, who.calf ? 14 : 24);
  const pitch = (u) => call.low(u) * tune * (1 + (who.calf ? 0.07 : 0.012) * restless(u));
  tone(strip, {
    seconds,
    pitch,
    level: (u) => level(u) * (1 - call.grain * (0.5 - 0.5 * cos(u * seconds * TAU * call.buzz))),
    overtones: falling(30, 0.72),
  });
  resonate(
    strip,
    [
      { pitch: 1500, q: 1.6, level: 0.9 },
      { pitch: 3400, q: 2.4, level: 0.9 },
      { pitch: 5600, q: 2.6, level: 0.45 },
    ],
    0.25,
  );
  if (call.high) tone(strip, { seconds, pitch: (u) => call.high(u) * tune, level: (u) => level(u) * 0.3, overtones: [1, 0.12] });
  trim(strip, 260, 9500);
  return { strip, pause: random.span(0.5, 1.6) };
}
/** soft whistles from close by */
function orcaWhistle(who, turn) {
  const random = who.random(turn);
  const seconds = random.span(0.5, 0.95);
  const strip = createStrip(seconds, HIGH);
  const base = random.span(4200, 6200) * who.pitch;
  const pitch = glide([0, 0.3, 0.6, 1], [base, base * random.span(1.1, 1.4), base * random.span(0.8, 1.1), base * random.span(0.9, 1.3)]);
  tone(strip, {
    seconds,
    pitch: (u) => pitch(u) * (1 + 0.02 * sin(u * seconds * TAU * 11) * ease((u - 0.5) * 3)),
    level: swell(0.2, 0.3),
    overtones: [1, 0.06],
  });
  return { strip, pause: 0.8, loud: 0.4 };
}

/* ---------- dolphin ---------- */

/** The signature whistle: every dolphin invents one in its first year and keeps it for life, like a name */
const whistles = new Map();
export function whistleOf(seed) {
  if (whistles.has(seed)) return whistles.get(seed);
  const r = createRandom(mixSeed(seed, 31));
  const low = r.span(3900, 5600);
  const high = low * r.span(1.65, 2.25);
  const middle = sqrt(low * high);
  const shape = r.pick([
    [low, high], // sweep up
    [low, high, low * 1.1], // hill
    [high * 0.9, low, high], // valley
    [middle, high, low, middle], // wave
    [low, middle, middle * 1.02, high], // step
    [high, middle, low * 1.05], // sweep down
  ]);
  const loops = r.pick([1, 1, 2, 2, 3]);
  const points = [];
  for (let i = 0; i < loops; i++) points.push(...shape.map((x) => x * r.span(0.98, 1.02)));
  const whistle = {
    seconds: min(1.05, r.span(0.34, 0.5) * (0.6 + 0.62 * loops)),
    pitch: glide(
      points.map((_, i) => i / (points.length - 1)),
      points,
    ),
  };
  if (whistles.size > 200) whistles.clear();
  whistles.set(seed, whistle);
  return whistle;
}
function whistle(who, turn, name) {
  const random = who.random(turn);
  const own = whistleOf(name);
  const seconds = own.seconds * random.span(0.94, 1.06) * (who.calf ? 0.72 : 1);
  const strip = createStrip(seconds, HIGH);
  const tune = who.calf ? 1.12 : random.span(0.985, 1.015);
  const wobble = who.calf ? 0.06 : 0.008;
  const restless = wander(random, seconds, who.calf ? 11 : 20);
  const pitch = (u) => own.pitch(u) * tune * (1 + wobble * restless(u));
  // high notes softer, so that it never hurts
  const level = (u) => swell(0.12, 0.2)(u) * min(1, 5600 / pitch(u)) ** 0.9 * (who.calf ? 0.75 + 0.25 * restless(1 - u) : 1);
  tone(strip, { seconds, pitch, level, overtones: [1, 0.09, 0.03] });
  return { strip, pause: random.span(0.7, 1.8) };
}
/** Burst pulses: clicks so fast that they turn into a squawk */
function squawk(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(0.9, HIGH);
  let at = 0.01;
  for (let i = 0; i < 3 && at < 0.65; i++) {
    const seconds = random.span(0.1, 0.24);
    const pace = random.span(240, 520);
    pulses(strip, {
      at,
      seconds,
      pulseRate: glide([0, 0.4, 1], [pace * 0.7, pace, pace * random.span(0.5, 0.9)]),
      level: swell(0.1, 0.3),
      body: smallClick(who, 4200),
      jitter: 0.02,
      random,
    });
    at += seconds + random.span(0.05, 0.14);
  }
  return { strip, pause: 0.8, loud: 0.7 };
}

/* ---------- narwhal ---------- */

const narwhalClick = (who, dull = 1) => [
  { pitch: 1650 * dull * who.pitch, decay: 0.0014, level: 1 },
  { pitch: 3900 * dull * who.pitch, decay: 0.0006, level: 0.7 },
  { pitch: 560 * who.pitch, decay: 0.004, level: 0.45 },
];
/** like a creaking door, slowing down or speeding up, sometimes with a whistle at the end */
function narwhalCreak(who, turn) {
  const random = who.random(turn);
  const seconds = random.span(0.8, 1.35);
  const down = random() < 0.55;
  const [from, to] = down ? [random.span(46, 70), random.span(11, 18)] : [random.span(13, 20), random.span(60, 95)];
  const strip = createStrip(seconds + 0.5, HIGH);
  pulses(strip, {
    seconds,
    pulseRate: glide([0, 0.5, 1], [from, sqrt(from * to), to]),
    level: swell(0.12, 0.15),
    body: narwhalClick(who),
    jitter: 0.04,
    shimmer: 0.2,
    random,
  });
  if (random() < 0.6) {
    const base = random.span(2300, 3800) * who.pitch;
    tone(strip, {
      at: seconds - 0.12,
      seconds: 0.55,
      pitch: glide([0, 0.4, 1], [base, base * random.span(0.85, 1.35), base * random.span(0.8, 1.2)]),
      level: (u) => 0.55 * swell(0.25, 0.4)(u),
      overtones: [1, 0.15, 0.06],
    });
  }
  return { strip, pause: random.span(0.7, 1.4) };
}
function knocks(who, turn) {
  const random = who.random(turn);
  const count = floor(random.span(4, 8));
  const every = random.span(0.1, 0.17);
  const strip = createStrip(count * every + 0.1, HIGH);
  clicks(
    strip,
    narwhalClick(who, 0.62),
    Array.from({ length: count }, (_, i) => ({ at: 0.004 + i * every * random.span(0.96, 1.04), level: 0.7 + 0.3 * random() })),
  );
  return { strip, pause: random.span(0.5, 1.2), body: 'click' };
}

/* ---------- fish: no voice, only a body that moves water ---------- */

function boom(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(1.3, LOW);
  const deep = random.span(70, 82) * who.pitch;
  tone(strip, {
    seconds: 1.1,
    pitch: glide([0, 0.25, 1], [deep * 1.25, deep, deep * 0.55]),
    level: (u) => ease(u / 0.05) * (1 - u) ** 2,
    overtones: [1, 0.55, 0.3, 0.18, 0.1],
  });
  rush(strip, { at: 0.03, seconds: 1.2, level: (u) => 1.1 * ease(u / 0.18) * (1 - u) ** 2, low: 90, high: (u) => 650 - 420 * u, random });
  return { strip, pause: 1.5 };
}
function swish(who, turn, count = 2) {
  const random = who.random(turn);
  const strip = createStrip(count * 0.34 + 0.35, LOW);
  for (let i = 0; i < count; i++) {
    const at = i * 0.34;
    rush(strip, {
      at,
      seconds: 0.42,
      level: (u) => sin(PI * min(1, u * 1.25)) ** 2,
      low: (u) => 240 + 900 * sin(PI * u),
      high: (u) => 1300 + 3600 * sin(PI * u),
      random,
    });
    tone(strip, {
      at: at + 0.1,
      seconds: 0.24,
      pitch: glide([0, 1], [118 * who.pitch, 52 * who.pitch]),
      level: (u) => 0.5 * ease(u / 0.05) * (1 - u) ** 2,
      overtones: [1, 0.4, 0.2],
    });
  }
  return { strip, pause: 1.2 };
}
function slap(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(1.1, LOW);
  rush(strip, { seconds: 0.05, level: (u) => 3 * (1 - u) ** 2, low: 300, high: 7000, random });
  tone(strip, {
    seconds: 0.4,
    pitch: glide([0, 0.2, 1], [210 * who.pitch, 120 * who.pitch, 58 * who.pitch]),
    level: (u) => ease(u / 0.015) * (1 - u) ** 2.4,
    overtones: [1, 0.5, 0.25, 0.12],
  });
  rush(strip, {
    at: 0.04,
    seconds: 1,
    level: (u) => 0.55 * ease(u / 0.1) * (1 - u) ** 2.2,
    low: 350,
    high: (u) => 4200 - 3000 * u,
    random,
  });
  return { strip, pause: 1.4 };
}
const softly = (strike) => (who, turn) => ({ ...strike(who, turn), loud: 0.6 });

/* ---------- who says what ---------- */

const swimmerOf = { whaleshark: boom, hammerhead: swish, manta: slap };
const VOICES = {
  humpback: {
    call: (w, t) => wop(w, t),
    answer: (w, t) => (w.random(t + 900)() < 0.5 ? grunts(w, t) : wop(w, t)),
    song: (w, t, o) => humpbackSong(w, t, o.sea ?? 0),
    click: (w, t) => grunts(w, t, 2), // they do not echolocate, so they only grunt
    buzz: (w, t) => grunts(w, t, 3),
    whisper: humpbackWhisper,
  },
  bluewhale: {
    call: blueB,
    answer: (w, t) => blueD(w, t),
    song: (w, t) => (t % 2 ? blueB : blueA)(w, t),
    click: (w, t) => blueD(w, t, 1),
    buzz: (w, t) => blueD(w, t, 1),
    whisper: (w, t) => blueD(w, t, 1, true),
  },
  spermwhale: {
    call: (w, t) => coda(w, t, codaOf(w.seed)),
    answer: (w, t, o) => coda(w, t, codaOf(o.to ?? w.seed), 0.95),
    song: (w, t) => (t % 3 === 2 ? coda(w, t, codaOf(w.seed + (t % 5))) : slowClicks(w, t, 4, 0.58)),
    click: (w, t) => slowClicks(w, t, 2, 0.5),
    buzz: (w, t) => ({
      strip: train(w, t, { seconds: 1.7, from: 9, to: 85, body: spermClick(w, 1.25), level: (u) => swell(0.05, 0.06)(u) * (1 - 0.55 * u) }),
      pause: 1,
      body: 'click',
    }),
    whisper: (w, t) => ({ ...coda(w, t, codaOf(w.seed), 0.7), loud: 0.35 }),
  },
  orca: {
    call: (w, t) => orcaCall(w, t, dialectOf(w.pod)[(w.seed + t) % 5]),
    // an orca answers with the same call it has just heard
    answer: (w, t, o) => orcaCall(w, t + 1, dialectOf(w.pod)[((o.to ?? w.seed) + t) % 5]),
    song: (w, t) => (t % 4 === 3 ? orcaWhistle(w, t) : orcaCall(w, t, dialectOf(w.pod)[(w.seed + (t >> 1)) % 5])),
    click: (w, t) => ({ strip: train(w, t, { seconds: 0.75, from: 14, to: 24, body: smallClick(w, 3600) }), pause: 0.6, body: 'click' }),
    buzz: (w, t) => ({ strip: train(w, t, { seconds: 1.0, from: 28, to: 230, body: smallClick(w, 3900) }), pause: 0.6 }),
    whisper: orcaWhistle,
  },
  dolphin: {
    call: (w, t) => whistle(w, t, w.seed),
    answer: (w, t, o) => whistle(w, t, o.to ?? w.seed), // calls you by your name
    song: (w, t) => (t % 5 === 1 ? squawk(w, t) : t % 5 === 3 ? VOICES.dolphin.click(w, t) : whistle(w, t, w.seed)),
    click: (w, t) => ({ strip: train(w, t, { seconds: 0.55, from: 20, to: 42, body: smallClick(w, 5200) }), pause: 0.4, body: 'click' }),
    buzz: (w, t) => ({ strip: train(w, t, { seconds: 0.85, from: 45, to: 380, body: smallClick(w, 5600), power: 1.3 }), pause: 0.5 }),
    whisper: (w, t) => ({ ...squawk(w, t), loud: 0.3 }),
  },
  narwhal: {
    call: narwhalCreak,
    answer: (w, t) => (w.random(t + 900)() < 0.5 ? knocks(w, t) : narwhalCreak(w, t)),
    song: (w, t) => (t % 3 === 1 ? knocks(w, t) : narwhalCreak(w, t)),
    click: (w, t) => ({ strip: train(w, t, { seconds: 0.8, from: 8, to: 15, body: narwhalClick(w, 1.3) }), pause: 0.6, body: 'click' }),
    buzz: (w, t) => ({ strip: train(w, t, { seconds: 1.1, from: 22, to: 240, body: narwhalClick(w, 1.5) }), pause: 0.6 }),
    whisper: (w, t) => ({ ...knocks(w, t), loud: 0.35 }),
  },
};
for (const [id, strike] of Object.entries(swimmerOf))
  VOICES[id] = {
    call: (w, t) => strike(w, t),
    answer: softly(strike),
    song: softly(boom),
    click: softly(strike),
    buzz: softly(strike),
    whisper: softly(strike),
  };

/** how strong the loud parts of each voice are painted, so that all animals sound equally near */
const LEVEL = {
  humpback: 0.2,
  bluewhale: 0.26,
  spermwhale: 0.17,
  orca: 0.13,
  dolphin: 0.085,
  narwhal: 0.13,
  whaleshark: 0.26,
  hammerhead: 0.2,
  manta: 0.2,
};

/** the voice of one animal: what makes it different from the others of its kind */
export function voiceOf(species, seed = 1, { calf = false, pod } = {}) {
  const r = createRandom(mixSeed(seed, species.length, 3));
  const size = r.span(0.9, 1.13) * (calf ? 1.9 : 1);
  return {
    seed,
    calf,
    pod: pod ?? floor(seed / 16),
    size, // of the hollow spaces: larger numbers, smaller animal
    pitch: size * r.span(0.96, 1.05),
    haste: calf ? 1.6 : r.span(0.94, 1.08),
    gap: calf ? 0.0022 : r.span(0.0034, 0.0064), // seconds between the echoes in the head of a sperm whale
    random: (turn) => createRandom(mixSeed(seed, turn, 11)),
  };
}

/**
 * Paints one sound: { samples, rate, seconds, pause }. pause: how long this animal would wait before the next part of a song.
 * kind: call, answer, song, click, buzz, whisper. turn counts the parts of a song or a talk.
 * to: seed of the animal that is being answered. sea: which song the humpbacks here sing. pod: family of an orca
 */
export function paintSound(species, kind, { seed = 1, turn = 0, calf = false, to, sea, pod } = {}) {
  const who = voiceOf(species, seed, { calf, pod });
  const { strip, pause, loud = 1, body } = (VOICES[species][kind] ?? VOICES[species].call)(who, turn, { to, sea });
  // clicks are nearly all silence, so they are measured by their peak, not by their strength
  finish(strip, body === 'click' ? 9 : LEVEL[species] * loud, body === 'click' ? 0.0015 : 0.008);
  if (body === 'click') for (let i = 0; i < strip.samples.length; i++) strip.samples[i] *= 0.8 * loud;
  return { samples: strip.samples, rate: strip.rate, seconds: strip.samples.length / strip.rate, pause };
}
