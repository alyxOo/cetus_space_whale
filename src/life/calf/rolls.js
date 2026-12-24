// A calf copies every roll of its mother, a moment later.

const COPY_AFTER = [0.45, 0.85]; // seconds

/** @param {import('./pair.js').Pair} pair */
export function createRolls(pair, random) {
  let seen = pair.mother.turnedGoal;
  let owed = 0; // radians that it still has to turn
  let owedAt = Infinity;
  const rolls = {
    /** from now on it watches the mother that it has at the moment */
    watch() {
      seen = pair.mother.turnedGoal;
    },
    /** it lies as she does and owes nothing */
    forget() {
      pair.body.turned = pair.body.turnedGoal = pair.mother.turned;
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
      pair.body.turnedGoal += owed;
      owed = 0;
      owedAt = Infinity;
    },
  };
  return rolls;
}
