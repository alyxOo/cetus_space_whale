// The pause: where you are, how far you have come, and what you can do now.
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { at } from '../page/elements.js';
import { countWorlds, here } from '../page/voyage.js';
import { state } from '../state.js';
import { drawSun } from './sun.js';

/** progress: see progress.js. news(): what happened to the save file, it comes before everything else. found(): what the logbook knows, { known, all } */
export function createPause({ progress, news, found }) {
  const words = texts.pause;
  return {
    draw() {
      const { voyage, seed, species, auto } = state;
      at('pauseVoyage').textContent = progress.nameOf(voyage, seed);
      at('pauseLine').textContent = news() || progress.lineNow();
      at('pauseOther').textContent = auto ? words.steer : words.watch;
      at('pauseAnimal').textContent = SPECIES[species].name;
      const { known, all } = found();
      at('pauseFound').textContent = words.found(known, all);
      at('pauseSun').replaceChildren(drawSun({ ...(here.voyage ? countWorlds(here.voyage) : { done: 0, total: 1 }), species }));
    },
  };
}
