// Game time. It stands still while the game is paused, so anything planned with later() waits too.

/** seconds. Shaders read it as uT, see render/stage.js */
export const time = { value: 0 };
const plans = [];
export const now = () => time.value;
export const later = (seconds, action) => plans.push({ at: now() + seconds, action });
export const forgetPlans = () => (plans.length = 0);
export function advanceClock(dt) {
  time.value += dt;
  for (let i = plans.length; i--;) if (plans[i].at <= now()) plans.splice(i, 1)[0].action();
}
