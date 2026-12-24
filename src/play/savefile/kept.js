// What the game keeps right now, as the entries of a save file, and whether the player is owed a file of it.
import { store } from '../../core/store.js';
import { isEntry, partsOf, STAYS_HERE } from './check.js';
import { hasMore } from './merge.js';

/** @returns {import('./check.js').Entries} */
export function collect() {
  const entries = {};
  for (const key of store.keys().filter(isEntry).sort()) entries[key] = store.get(key);
  for (const key of STAYS_HERE) delete entries.prefs?.[key];
  if (!partsOf(entries.prefs).length) delete entries.prefs;
  return entries;
}

/**
 * The note about the last file that was handed over. It survives closing the page. at: when that was. owed: since then something happened that a player
 * would miss. Without this note everything is owed
 */
export function debt() {
  const note = store.get('download');
  return { at: 0, owed: !note && hasMore(collect()), ...note };
}
export const owe = (owed) => store.set('download', { ...debt(), owed });
/** the player has just got a file. owed: something happened meanwhile */
export const paid = (owed = false) => store.set('download', { at: Date.now(), owed });
