// The voice of the bottlenose dolphin, a little lower than in nature: the whistle that is its name, squawks, and clicks.
import { min, sqrt } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { BRIGHT, createStrip, pulses, tone, wander } from '../synth.js';
import { clickRow, smallClick } from './clicks.js';
import { glide, swell } from './curves.js';
import { mixSeed } from './individual.js';

const MOST_NAMES = 200; // more are not remembered at a time

/** what a whistle can look like between its lowest and its highest note */
const shapes = (low, high, middle = sqrt(low * high)) => [
  [low, high], // sweep up
  [low, high, low * 1.1], // hill
  [high * 0.9, low, high], // valley
  [middle, high, low, middle], // wave
  [low, middle, middle * 1.02, high], // step
  [high, middle, low * 1.05], // sweep down
];
function inventWhistle(r) {
  const low = r.span(3900, 5600);
  const high = low * r.span(1.65, 2.25);
  const shape = r.pick(shapes(low, high));
  const loops = r.pick([1, 1, 2, 2, 3]);
  const points = Array.from({ length: loops }, () => shape.map((x) => x * r.span(0.98, 1.02))).flat();
  return {
    seconds: min(1.05, r.span(0.34, 0.5) * (0.6 + 0.62 * loops)),
    pitch: glide(
      points.map((_, i) => i / (points.length - 1)),
      points,
    ),
  };
}
const names = new Map();
/** The signature whistle: every dolphin invents one in its first year and keeps it for life, like a name */
export function whistleOf(seed) {
  if (!names.has(seed)) {
    if (names.size > MOST_NAMES) names.clear();
    names.set(seed, inventWhistle(createRandom(mixSeed(seed, 31))));
  }
  return names.get(seed);
}

/** name: seed of the dolphin whose whistle it is */
function whistle(who, turn, name) {
  const random = who.random(turn);
  const own = whistleOf(name);
  const seconds = own.seconds * random.span(0.94, 1.06) * (who.calf ? 0.72 : 1);
  const strip = createStrip(seconds, BRIGHT);
  const tune = who.calf ? 1.12 : random.span(0.985, 1.015);
  const wobble = who.calf ? 0.06 : 0.008;
  const restless = wander(random, seconds, who.calf ? 11 : 20);
  const pitch = (u) => own.pitch(u) * tune * (1 + wobble * restless(u));
  const ends = swell(0.12, 0.2);
  // high notes softer, so that it never hurts
  const level = (u) => ends(u) * min(1, 5600 / pitch(u)) ** 0.9 * (who.calf ? 0.75 + 0.25 * restless(1 - u) : 1);
  tone(strip, { seconds, pitch, level, overtones: [1, 0.09, 0.03] });
  return { strip, pause: random.span(0.7, 1.8) };
}
/** Burst pulses: clicks so fast that they turn into a squawk */
function squawk(who, turn) {
  const random = who.random(turn);
  const strip = createStrip(0.9, BRIGHT);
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
const click = (who, turn) => ({
  strip: clickRow(who, turn, { seconds: 0.55, from: 20, to: 42, body: smallClick(who, 5200) }),
  pause: 0.4,
  byPeak: true,
});

/** @type {import('../calls.js').SpeciesVoice} */
export const dolphin = {
  level: 0.09,
  carry: 1.2,
  phrase: { parts: 3, each: 1.8 },
  kinds: {
    call: (who, turn) => whistle(who, turn, who.seed),
    // it calls you by your name
    answer: (who, turn, { to = who.seed }) => whistle(who, turn, to),
    song: (who, turn) => (turn % 5 === 1 ? squawk(who, turn) : turn % 5 === 3 ? click(who, turn) : whistle(who, turn, who.seed)),
    click,
    buzz: (who, turn) => ({
      strip: clickRow(who, turn, { seconds: 0.85, from: 45, to: 380, body: smallClick(who, 5600), power: 1.3 }),
      pause: 0.5,
    }),
    whisper: (who, turn) => ({ ...squawk(who, turn), loud: 0.3 }),
  },
};
