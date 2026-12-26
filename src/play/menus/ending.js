// What a voyage came to, shown when all of its worlds are done, and the credits.
import { round } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { at, make } from '../page/elements.js';
import { countWorlds, here } from '../page/voyage.js';
import { friends, state } from '../state.js';

export function drawFinale() {
  const words = texts.finale;
  const { heading, lines: story } = words[state.voyage] ?? words.endless;
  const { done: worlds, total } = here.voyage ? countWorlds(here.voyage) : { done: state.awake.size, total: state.awake.size };
  at('finaleHeading').textContent = heading;
  at('finaleLines').replaceChildren(...story(total - worlds).map((line) => make('p', {}, line)));
  const { stats } = words;
  const bites = round(state.krill);
  const species = friends().length;
  const lines = [
    [words.time(state.seconds), stats.time()],
    [bites.toLocaleString('en-US'), stats.krill(bites)],
    [worlds, stats.worlds(worlds)],
    [species, stats.friends(species)],
  ];
  at('finaleStats').replaceChildren(...lines.map(([value, what]) => make('div', {}, make('dt', {}, what), make('dd', {}, String(value)))));
}
export function drawCredits() {
  const entry = ([what, who, licence, address]) => {
    const link = make('a', { href: address, target: '_blank', rel: 'noopener' }, licence);
    return make('div', {}, make('dt', {}, what), make('dd', {}, who), make('dd', {}, link));
  };
  at('creditList').replaceChildren(...texts.credits.list.map(entry));
}
