// The voice of the orca: calls that jump in pitch and belong to a whole family, soft whistles from close by, and clicks.
import { clamp, cos, ease, floor, sin, TAU } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { familyOf } from '../../data/species.js';
import { BRIGHT, createStrip, falling, resonate, tone, trim, wander } from '../synth.js';
import { clickRow, smallClick } from './clicks.js';
import { glide, swell } from './curves.js';
import { mixSeed } from './individual.js';

const CALLS_PER_POD = 5;
const HEAD = [
  { pitch: 1500, q: 1.6, level: 0.9 },
  { pitch: 3400, q: 2.4, level: 0.9 },
  { pitch: 5600, q: 2.6, level: 0.45 },
];

/** a pitch made of straight pieces, for a voice that jumps */
const jumping = (xs, ys) => (u) => {
  let i = 0;
  while (i < xs.length - 2 && u > xs[i + 1]) i++;
  return ys[i] * (ys[i + 1] / ys[i]) ** clamp((u - xs[i]) / (xs[i + 1] - xs[i]));
};

/** a row of short pieces, often with a second, high voice on top */
function inventCall(r) {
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
    low: jumping(
      xs.map((x) => x / seconds),
      low,
    ),
    high: r() < 0.7 ? glide([0, 0.45, 1], [top, top * r.span(0.8, 1.35), top * r.span(0.7, 1.2)]) : null,
    grain: r.span(0.1, 0.6),
    buzz: r.span(60, 130),
  };
}
const dialects = new Map();
/** the calls of a pod, the same for all its members */
function dialectOf(pod) {
  if (!dialects.has(pod)) {
    const r = createRandom(mixSeed(pod, 77));
    dialects.set(
      pod,
      Array.from({ length: CALLS_PER_POD }, () => inventCall(r)),
    );
  }
  return dialects.get(pod);
}

/** which: any number, it picks one of the calls of the pod */
function podCall(who, turn, which) {
  const call = dialectOf(who.pod)[which % CALLS_PER_POD];
  const random = who.random(turn);
  const seconds = (call.seconds * random.span(0.94, 1.08)) / who.haste;
  const strip = createStrip(seconds + 0.02, BRIGHT);
  const tune = who.pitch * random.span(0.98, 1.02);
  const level = (u) => ease(u / 0.05) * ease((1 - u) / 0.12) * (0.8 + 0.2 * sin(u * 9 + turn));
  const restless = wander(random, seconds, who.calf ? 14 : 24);
  tone(strip, {
    seconds,
    pitch: (u) => call.low(u) * tune * (1 + (who.calf ? 0.07 : 0.012) * restless(u)),
    level: (u) => level(u) * (1 - call.grain * (0.5 - 0.5 * cos(u * seconds * TAU * call.buzz))),
    overtones: falling(30, 0.72),
  });
  resonate(strip, HEAD, 0.25);
  if (call.high) tone(strip, { seconds, pitch: (u) => call.high(u) * tune, level: (u) => level(u) * 0.3, overtones: [1, 0.12] });
  trim(strip, 260, 9500);
  return { strip, pause: random.span(0.5, 1.6) };
}

/** soft whistles from close by */
function whistle(who, turn) {
  const random = who.random(turn);
  const seconds = random.span(0.5, 0.95);
  const strip = createStrip(seconds, BRIGHT);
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

/** @type {import('../calls.js').SpeciesVoice} */
export const orca = {
  level: 0.14,
  carry: 1.1,
  phrase: { parts: 3, each: 1.8 },
  kinds: {
    call: (who, turn) => podCall(who, turn, who.seed + turn),
    // it answers another orca with the same call that it has just heard, in its own voice (Miller et al. 2004)
    answer: (who, turn, { to, heard = turn }) =>
      to === undefined ? podCall(who, turn + 1, who.seed + turn) : podCall({ ...who, pod: familyOf(to) }, turn + 1, to + heard),
    song: (who, turn) => (turn % 4 === 3 ? whistle(who, turn) : podCall(who, turn, who.seed + (turn >> 1))),
    click: (who, turn) => clickRow(who, turn, { seconds: 0.75, from: 14, to: 24, body: smallClick(who, 3600), pause: 0.6, byPeak: true }),
    buzz: (who, turn) => clickRow(who, turn, { seconds: 1.0, from: 28, to: 230, body: smallClick(who, 3900), pause: 0.6 }),
    whisper: whistle,
  },
};
