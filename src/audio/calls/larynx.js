// The source of every baleen whale voice: folds of the larynx that press on a cushion of fat, a tone that can creak, with air behind it.
import { cos, TAU } from '../../core/math.js';
import { falling, rush, tone, wander } from '../synth.js';

const OVERTONES = 28;

/**
 * slope: how fast the overtones fall off, a small one buzzes. creak: 0..1, beats: how many creaks a second, air: how much breath is heard
 * @param {import('../synth.js').Strip} strip
 * @param {{ at?: number, seconds: number, pitch: import('../synth.js').Curve, level: import('../synth.js').Curve, slope: number, creak: number,
 *   beats?: number, air?: number, random: import('../synth.js').Random }} sound
 */
export function larynx(strip, { at = 0, seconds, pitch, level, slope, creak, beats = 34, air = 0.05, random }) {
  const slow = wander(random, seconds, 7);
  const quick = wander(random, seconds, 38);
  const push = wander(random, seconds, 11);
  const alive = (u) => pitch(u) * (1 + 0.012 * slow(u) + 0.006 * quick(u));
  const shaped = (u) => level(u) * (1 + 0.16 * push(u)) * (1 - creak * (0.5 - 0.5 * cos(u * seconds * TAU * beats + 2 * slow(u))));
  const overtones = falling(OVERTONES, slope);
  tone(strip, { at, seconds, pitch: alive, level: shaped, overtones });
  // half the pitch underneath, as folds do when they are pressed hard
  if (creak > 0.25) tone(strip, { at, seconds, pitch: (u) => alive(u) / 2, level: (u) => shaped(u) * creak * 0.8, overtones });
  if (air) rush(strip, { at, seconds, level: (u) => level(u) * air, low: (u) => pitch(u) * 1.5, high: 2600, random });
}
