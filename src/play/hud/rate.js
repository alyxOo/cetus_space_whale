// Counts the pictures a second in the corner of the screen, for those who want to know.
import { round } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { at } from '../page/elements.js';

const EVERY = 500; // milliseconds between two counts

export function createRate() {
  const sign = at('rate');
  let pictures = 0;
  let since = null; // when it began to count, in milliseconds
  return {
    show(on) {
      sign.hidden = !on;
      since = null;
    },
    /** call it for every picture that was drawn, with the time in milliseconds */
    count(time) {
      if (sign.hidden) return;
      if (since === null || time - since > EVERY * 4)
        [since, pictures] = [time, 0]; // it has just begun, or there was a pause
      else if ((pictures++, time - since >= EVERY)) {
        sign.textContent = texts.graphics.perSecond(round((pictures * 1000) / (time - since)));
        [since, pictures] = [time, 0];
      }
    },
  };
}
