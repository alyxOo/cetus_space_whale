// Your calf grows while you swim. How far it has come is kept for every species that you have been, and the great moments of its life are news.
import { abs } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { calves, state } from '../state.js';

const NEWS = 7; // seconds
const NOTICE = 0.001; // of a childhood: a smaller difference between the calf at your side and the one that is kept is only rounding

export function createChildhood({ flight, life, hud }) {
  life.on('calf', ({ what }) => hud.say(texts.news.calf[what], NEWS));

  return {
    /** a save file may have brought a calf that is older than the one at your side */
    restore() {
      const kept = calves[state.species];
      const here = life.childhood;
      if (!kept || !here || (kept.number === here.number && abs(kept.age - here.age) < NOTICE)) return;
      life.setPlayer(flight.animal, kept);
    },
    step(dt) {
      life.raise(dt);
      if (life.childhood) calves[state.species] = life.childhood;
    },
  };
}
