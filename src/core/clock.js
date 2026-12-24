// Game time. It stands still while the game is paused, so anything planned with later() waits too.
import { shared } from '../render/stage.js';

const plans = [];
export const now = () => shared.uT.value;
export const later = (seconds, action) => plans.push({ at: now() + seconds, action });
export const forgetPlans = () => (plans.length = 0);
export function advanceClock(dt) {
  shared.uT.value += dt;
  for (let i = plans.length; i--;) if (plans[i].at <= now()) plans.splice(i, 1)[0].action();
}
