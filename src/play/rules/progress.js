// How far the story of a voyage has come, and the finale once there is nothing left to do.
import { max } from '../../core/math.js';
import { saveVoyage, state } from '../state.js';
import { isDone, storyOf } from '../story.js';

/** @typedef {ReturnType<typeof createProgress>} Progress */

export function createProgress({ world, onFinale }) {
  const story = storyOf(world);
  let finaleIn = 0; // seconds, as soon as the last thing is done

  const progress = {
    /** the worlds that belong to the story */
    story,
    /** how many of them are done */
    count: () => story.filter(isDone).length,
    share: () => progress.count() / max(1, story.length),
    /** Something was done. If it was the last thing, the finale begins in so many seconds, when the news about it are over */
    check(seconds) {
      if (progress.count() === story.length && !state.finished) finaleIn = seconds;
    },
    step(dt) {
      if (finaleIn <= 0) return;
      finaleIn -= dt;
      if (finaleIn > 0) return;
      state.finished = true;
      saveVoyage();
      onFinale();
    },
  };
  return progress;
}
