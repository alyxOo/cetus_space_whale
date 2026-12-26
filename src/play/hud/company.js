// Who swims with you, at the bottom left, and what they do for you. It lights up while they are at it.
import { texts } from '../../data/texts.js';
import { at, make, shape } from '../page/elements.js';

const LINES = 4; // more would not fit

/** the same kind of animal in one line, with its number */
function gather(companions) {
  const kinds = new Map();
  for (const { name, species, help } of companions) {
    const key = name + species;
    kinds.set(key, { name, species, help, count: (kinds.get(key)?.count ?? 0) + 1 });
  }
  return [...kinds.values()].map(({ species, name, help, count }) => ({
    species,
    help,
    count: count > 1 ? count : '',
    name: count > 1 ? (texts.species[species]?.plural ?? name) : name,
  }));
}

/** help: { words, state }, see stateOf() in play/company.js. Your calf does nothing for you yet */
function makeLine({ species, count, name, help }) {
  const words = [make('b', {}, name), help && make('small', {}, help.words)].filter(Boolean);
  return make('li', { 'data-help': help?.state ?? null }, shape(species), make('span', {}, `${count} `, ...words));
}

export function createCompany() {
  const company = at('company');
  let shown = '';
  return {
    update(companions = []) {
      const lines = gather(companions).slice(0, LINES);
      const mark = JSON.stringify(lines);
      if (mark === shown) return;
      shown = mark;
      company.hidden = !lines.length;
      company.querySelector('ul').replaceChildren(...lines.map(makeLine));
    },
  };
}
