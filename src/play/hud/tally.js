// The worlds counted at the top left, with a star for each one that belongs to the story.
import { texts } from '../../data/texts.js';
import { at, createLabel, restart } from '../page/elements.js';
import { countWorlds, here } from '../page/voyage.js';
import { state } from '../state.js';

const PAUSE = 0.4; // seconds between two counts

export function createTally() {
  const tally = at('tally');
  const [number, unit] = tally.firstElementChild.children;
  const setNumber = createLabel(number);
  const stars = at('mainStars');
  let counted = null; // the voyage that is counted
  let wait = 0;
  return {
    update(dt) {
      const { voyage } = here;
      if (!voyage) return;
      const story = voyage.id === 'solar' ? [] : (voyage.main ?? []);
      if (voyage !== counted) {
        counted = voyage;
        wait = 0;
        unit.textContent = (texts.voyages[voyage.id] ?? texts.voyages.cetus).count;
        stars.replaceChildren(...story.map(() => document.createElement('i')));
      }
      if ((wait -= dt) > 0) return;
      wait = PAUSE;
      const { done, total } = countWorlds(voyage);
      if (setNumber(texts.logbook.found(done, total)) && done) restart(tally, 'new');
      story.forEach((id, i) => stars.children[i].classList.toggle('on', state.awake.has(id)));
    },
  };
}
