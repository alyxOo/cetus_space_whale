// What the toothed whales share: clicks from fat lips below the blowhole, in rows that speed up toward their prey.
import { BRIGHT, createStrip, pulses } from '../synth.js';
import { swell } from './curves.js';

/** one click of a small head */
export const smallClick = (who, pitch) => [
  { pitch: pitch * who.pitch, decay: 0.00028, level: 1 },
  { pitch: pitch * 1.9 * who.pitch, decay: 0.00016, level: 0.6 },
  { pitch: pitch * 0.32 * who.pitch, decay: 0.0011, level: 0.45 },
];

/**
 * A row of clicks that speeds up or slows down. from, to: clicks a second. power: 1 changes evenly, more changes late. body: how one click rings.
 * pause, byPeak: see Utterance in calls.js
 * @param {import('./individual.js').Individual} who
 * @param {number} turn
 * @param {{ seconds: number, from: number, to: number, power?: number, body: import('../synth.js').Ring[], level?: import('../synth.js').Curve,
 *   pause: number, byPeak?: boolean }} row
 */
export function clickRow(who, turn, { seconds, from, to, power = 1.6, body, level = swell(0.1, 0.12), pause, byPeak }) {
  const strip = createStrip(seconds + 0.03, BRIGHT);
  pulses(strip, {
    seconds,
    pulseRate: (u) => from * (to / from) ** (u ** power),
    level,
    body,
    jitter: 0.03,
    shimmer: 0.15,
    random: who.random(turn),
  });
  return { strip, pause, byPeak };
}
