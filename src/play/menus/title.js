// The title: go on or begin, and what with.
import { prefs } from '../../core/store.js';
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { canQuit, quit } from '../host.js';
import { at } from '../page/elements.js';
import { canFillScreen } from '../page/fullscreen.js';
import { drawSky } from './skies.js';

/** choice: { voyage, seed, species }, what the start button begins with. news(): what happened to the save file, it comes before everything else */
export function createTitle({ choice, progress, screens, start, change, fullscreen, news }) {
  at('start').onclick = () => start({ auto: false });
  at('watch').onclick = () => start({ auto: true });
  at('watch').title = texts.title.autoHint;
  at('pickVoyage').onclick = () => screens.show('voyages');
  at('pickAnimal').onclick = () => screens.show('animals');
  at('titleSound').onclick = () => change('sound', !prefs.sound);
  at('titleFull').hidden = !canFillScreen();
  at('titleFull').onclick = fullscreen;
  at('quit').hidden = !canQuit();
  at('quit').onclick = quit;

  const drawSound = () => at('titleSound').setAttribute('aria-pressed', prefs.sound);
  return {
    drawSound,
    draw() {
      const { voyage, seed, species } = choice;
      const saved = progress.saved(voyage, seed);
      const isBegun = saved && (saved.awake?.length || saved.visited?.length || saved.seconds > 20); // after its finale it goes on as well
      const [first, line] = [at('start').firstElementChild, at('titleLine')];
      first.textContent = isBegun ? texts.title.keep : texts.title.start;
      line.textContent = news() || (isBegun ? progress.lineOf(voyage, seed) : texts.voyages[voyage].line);
      line.classList.toggle('news', !!news());
      at('pickVoyage').querySelector('b').textContent = progress.nameOf(voyage, seed);
      drawSky(at('pickVoyage').querySelector('.emblem'), voyage, seed);
      at('pickAnimal').querySelector('b').textContent = SPECIES[species].name;
      at('pickAnimal')
        .querySelector('use')
        .setAttribute('href', '#shape-' + species);
      drawSound();
    },
  };
}
