// Loading a save: it is united with what is here, in the store, in memory and in the settings.
import { store } from '../../core/store.js';
import { saveVoyage, state, takeIn } from '../state.js';
import { isEntry, itemsOf, partsOf } from './check.js';
import { collect, owe } from './kept.js';
import { hasMore, merge, union } from './merge.js';

/**
 * Returns a function that takes over the entries of a save
 * @param {object} game
 * @param {(key: string, value: any) => void} game.change sets one of the prefs
 * @param {() => void} game.restored a save was taken over, or what was done in another tab
 */
export function createLoader({ change, restored }) {
  // The display writes a list of its own when a lesson is learned, and that one knows nothing of the lessons from a file
  let learned = [];
  store.watch((key, now) => {
    if (key !== 'lessons') return;
    if (!now) learned = [];
    if (learned.some((id) => !itemsOf(now).includes(id))) store.set(key, union(now, learned));
  });

  // The game may be open twice, in two tabs or as an app beside a tab. Both hold their progress in memory, and the one that is used last would write its own
  // over that of the other. So what is done there comes in here at once, unless somebody swims in both. The settings follow by themselves, see core/store.js
  store.watchOthers((key) => {
    if (!isEntry(key) || key === 'prefs' || state.mode === 'play' || state.mode === 'loading') return;
    takeIn();
    restored();
  });

  /** isPicked: the player has picked this save by hand @param {import('./check.js').Entries} entries */
  return (entries, isPicked = false) => {
    if (state.mode !== 'title' && state.mode !== 'loading') saveVoyage(); // what happened since the last time counts too
    const chosen = store.get('prefs') ?? {};
    const both = merge(collect(), entries, isPicked);
    learned = entries.lessons ?? [];
    for (const [key, value] of Object.entries(both)) if (key !== 'prefs') store.set(key, value);
    takeIn();
    owe(hasMore(both, entries));
    // what somebody has chosen here stays
    for (const [key, value] of partsOf(entries.prefs)) if (!Object.hasOwn(chosen, key)) change(key, value);
    restored();
  };
}
