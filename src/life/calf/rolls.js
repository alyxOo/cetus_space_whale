// A calf copies the rolls of its mother, a moment later. A newborn mostly only watches, later it copies nearly all of them.
import { abs, cos, sign, TAU } from '../../core/math.js';

const COPY_AFTER = [0.45, 0.85]; // seconds
const WHOLE = TAU - 1e-6; // a whole turn, a little less because sums are never exact
const UPRIGHT = 0.95; // the cosine of how far it lies turned. Below this it lies on its side or on its back

/** @param {import('./pair.js').Pair} pair */
export function createRolls(pair, random) {
  const { temper } = pair;
  let seen = pair.mother.turnedGoal;
  let owed = 0; // radians that it still has to turn to lie as she does
  let owedAt = Infinity;
  const rolls = {
    /** from now on it watches the mother that it has at the moment */
    watch() {
      seen = pair.mother.turnedGoal;
    },
    /** it lies as she does and owes nothing. If she is just rolling over, it goes on with her until the end of the roll */
    forget() {
      const { turned, turnedGoal, turnedSpeed } = pair.mother;
      Object.assign(pair.body, { turned, turnedGoal, turnedSpeed });
      owed = 0;
      rolls.watch();
    },
    copy(clock) {
      const change = pair.mother.turnedGoal - seen;
      if (change !== 0) {
        rolls.watch();
        if (owedAt === Infinity) owedAt = clock + random.span(...COPY_AFTER);
        owed += change;
      }
      if (clock <= owedAt) return;
      owedAt = Infinity;
      const isUpright = cos(pair.body.turnedGoal) > UPRIGHT;
      if (!isUpright || random() < temper.copies) {
        pair.body.turnedGoal += owed;
        owed = 0;
        return;
      }
      // it has only watched. Whole turns are over by now, and half of one is made good when she turns back or goes on
      while (abs(owed) >= WHOLE) owed -= TAU * sign(owed);
      if (abs(owed) < 1e-6) owed = 0;
    },
  };
  return rolls;
}
