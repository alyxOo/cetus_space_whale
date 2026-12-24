// Who swims with you, at the bottom left.
import { texts } from '../../data/texts.js';
import { at, make, shape } from '../page/elements.js';

const LINES = 4; // more would not fit

/** the same kind of animal in one line, with its number */
function gather(companions) {
  const kinds = new Map();
  for (const { name, species } of companions) {
    const key = name + species;
    kinds.set(key, { name, species, count: (kinds.get(key)?.count ?? 0) + 1 });
  }
  return [...kinds.values()].map(({ species, name, count }) => ({
    species,
    count: count > 1 ? count : '',
    name: count > 1 ? (texts.species[species]?.plural ?? name) : name,
  }));
}

export function createCompany() {
  const company = at('company');
  let shown = '';
  return {
    update(companions = []) {
      const lines = gather(companions);
      const mark = JSON.stringify(lines);
      if (mark === shown) return;
      shown = mark;
      company.hidden = !lines.length;
      company
        .querySelector('ul')
        .replaceChildren(
          ...lines.slice(0, LINES).map(({ species, count, name }) => make('li', {}, shape(species), `${count} `, make('span', {}, name))),
        );
    },
  };
}
