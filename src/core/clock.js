// Game time. It stands still while the game is paused, so anything planned with later() waits too.

/** seconds. Shaders read it as uT, see render/stage.js */
export const time = { value: 0 };
const plans = [];
export const now = () => time.value;
export const later = (seconds, action) => plans.push({ at: now() + seconds, action });
export const forgetPlans = () => (plans.length = 0);
/** What is due happens one after the other, the earliest first. An action may forget all the rest, and what it plans itself waits for the next frame at least */
export function advanceClock(dt) {
  time.value += dt;
  if (plans.every(({ at }) => at > now())) return;
  const due = plans.filter(({ at }) => at <= now()).sort((a, b) => a.at - b.at);
  for (const plan of due) {
    const i = plans.indexOf(plan);
    if (i < 0) continue; // forgotten a moment ago
    plans.splice(i, 1);
    plan.action();
  }
}
