// The breath of a calf, and the whisper with which it answers its mother.
import { max, min } from '../../core/math.js';

const HOLDS_BREATH = new Set(['drink', 'hide', 'eat']); // while it does this
const ANSWERS = [0.9, 1.7]; // seconds after her call

/** @param {import('./pair.js').Pair} pair */
export function createVoice(pair, random, { onBreath, onWhisper }) {
  const { habits, temper } = pair;
  const nextBreath = () => random.span(...habits.breath) * temper.air;
  let breathAt = nextBreath();
  let whisperAt = Infinity;
  let sounding = 0; // seconds that its whisper still lasts
  return {
    /** she has called */
    answer(clock) {
      if (whisperAt === Infinity) whisperAt = clock + random.span(...ANSWERS);
    },
    /** how strongly it sounds at the moment, 0..1 */
    sound(dt) {
      sounding = max(0, sounding - dt);
      return sounding > 0 ? min(1, sounding * 2) : 0;
    },
    breathe(clock, mode) {
      if (clock > breathAt && !HOLDS_BREATH.has(mode)) {
        breathAt = clock + nextBreath();
        onBreath?.(pair.body);
      }
      if (clock > whisperAt) {
        whisperAt = Infinity;
        sounding = 0.9;
        onWhisper?.(pair.body, pair.age);
      }
    },
  };
}
