// The voice of the sperm whale: nothing but clicks. Each one bounces between two sacs of air in its head, so it comes as a row of pulses.
import { floor, max, sin } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { familyOf } from '../../data/species.js';
import { BRIGHT, clicks, createStrip } from '../synth.js';
import { clickRow } from './clicks.js';
import { swell } from './curves.js';
import { mixSeed } from './individual.js';

/** dull: below 1 the click sounds duller, above 1 sharper */
const oneClick = (who, dull = 1) => [
  { pitch: 2900 * dull * who.pitch, decay: 0.00085, level: 1 },
  { pitch: 6800 * dull * who.pitch, decay: 0.0004, level: 0.7 },
  { pitch: 1150 * who.pitch, decay: 0.0018, level: 0.7 },
  { pitch: 430 * who.pitch, decay: 0.005, level: 0.4 },
];
/** each click with its echoes inside the head. gap: seconds between them */
const echoing = (gap, list) =>
  list.flatMap(({ at, level }) => [1, 0.5, 0.24, 0.1].map((k, i) => ({ at: at + i * gap, level: level * k * (i % 2 ? -1 : 1) })));

// codas: when each click comes, in seconds. Clans know each other by them
const CODAS = [
  [0, 0.3, 0.6, 0.71, 0.82], // 1+1+3, the most common one in the eastern Caribbean
  [0, 0.21, 0.42, 0.63, 0.84], // five regular ones
  [0, 0.27, 0.54, 0.81],
  [0, 0.17, 0.48, 0.58, 0.68],
  [0, 0.15, 0.3, 0.45, 0.6, 0.75],
  [0, 0.12, 0.25, 0.4, 0.58, 0.8, 1.06],
];
/** The coda of a family, the same for all its members. The first three are common, the fourth is rare, the last two are never chosen */
const codaOf = (pod) => CODAS[floor(createRandom(mixSeed(pod, 5))() * 3.4)];

function coda(who, turn, beat, tempo = 1) {
  const random = who.random(turn);
  const stretch = tempo * random.span(0.94, 1.07) * (who.calf ? random.span(0.85, 1.2) : 1); // they play with the time, like musicians
  const list = beat.map((at, i) => ({
    at: 0.004 + max(0, at * stretch + random.span(-0.004, 0.004) * (who.calf ? 5 : 1)), // nothing comes before the first one
    level: 0.8 + 0.2 * sin(i * 1.7 + 1),
  }));
  const strip = createStrip(list.at(-1).at + 0.09, BRIGHT);
  clicks(strip, oneClick(who), echoing(who.gap, list));
  return { strip, pause: random.span(1.6, 2.6), byPeak: true };
}
/** every: seconds from one click to the next */
function slowClicks(who, turn, count, every) {
  const random = who.random(turn);
  const strip = createStrip(count * every + 0.1, BRIGHT);
  const list = Array.from({ length: count }, (_, i) => ({ at: 0.004 + i * every * random.span(0.97, 1.03), level: 1 }));
  clicks(strip, oneClick(who, 0.8), echoing(who.gap, list));
  return { strip, pause: every, byPeak: true };
}
/** the last moments of a catch: faster and faster, and softer toward the end */
function buzz(who, turn) {
  const ends = swell(0.05, 0.06);
  const level = (u) => ends(u) * (1 - 0.55 * u);
  return clickRow(who, turn, { seconds: 1.7, from: 9, to: 85, body: oneClick(who, 1.25), level, pause: 1, byPeak: true });
}

/** @type {import('../calls.js').SpeciesVoice} */
export const spermwhale = {
  level: 0.17,
  carry: 1.4,
  phrase: { parts: 3, each: 3 },
  kinds: {
    call: (who, turn) => coda(who, turn, codaOf(who.pod)),
    // it repeats the coda of the other one
    answer: (who, turn, { to }) => coda(who, turn, codaOf(to === undefined ? who.pod : familyOf(to)), 0.95),
    song: (who, turn) => (turn % 3 === 2 ? coda(who, turn, codaOf(who.seed + (turn % 5))) : slowClicks(who, turn, 4, 0.58)),
    click: (who, turn) => slowClicks(who, turn, 2, 0.5),
    buzz,
    whisper: (who, turn) => ({ ...coda(who, turn, codaOf(who.pod), 0.7), loud: 0.35 }),
  },
};
