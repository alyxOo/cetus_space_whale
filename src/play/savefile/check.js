// What may come in from a save file: only what the game knows and what makes sense, and never a word that could get on the screen.
// An entry is what core/store.js keeps under one key.
import { NEBULAE } from '../../data/nebulae.js';
import { COMPANIONS, PHENOMENA, VISITORS } from '../../data/phenomena.js';
import { SPECIES, SPECIES_IDS } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { VOYAGES } from '../../data/voyages.js';
import { recordOf, slotOf } from '../state.js';

/**
 * Everything the game keeps, by the keys of the store. Under `voyage-cetus`, `voyage-solar` and `voyage-endless-<number>` stands what is saved of a voyage
 * @typedef {{
 *   logbook?: import('../state.js').Logbook,
 *   calves?: import('../state.js').Calves,
 *   last?: { voyage: string, seed: number, species: string },
 *   lessons?: string[],
 *   prefs?: Record<string, any>,
 *   [slot: `voyage-${string}`]: import('../state.js').SavedVoyage,
 * }} Entries
 */

/** larger numbers and longer lists make no sense */
const MOST = { krill: 1e9, seconds: 1e9, exchanges: 1e6, sky: 999999, worlds: 64, calves: 1e4, waits: 3600, again: 1e4 };
const SKY = '[1-9]\\d{0,5}'; // the number of an endless sky
const VOYAGE = new RegExp(`^voyage-(?:${Object.keys(VOYAGES).join('|')}|endless-${SKY})$`);
const ENDLESS_WORLD = new RegExp(`^e(${SKY})-([a-z]{3,20})$`);
const VISITS = [...VISITORS.map((o) => o.kind), ...COMPANIONS.map((o) => o.id), ...Object.keys(NEBULAE)];
const ENDLESS_SIGHT = new RegExp(`^(?:${VISITS.join('|')})-${SKY}$`);
const SIGHTS = new Set(Object.values(PHENOMENA).flatMap((list) => list.map((o) => o.id)));
const WORLDS = new Map(Object.values(VOYAGES).flatMap((v) => v.bodies.map(({ id, name }) => [id, { name, voyage: v.id }])));

export const isObject = (thing) => typeof thing === 'object' && thing !== null && !Array.isArray(thing);
/** the parts of an object and the items of a list, or none if it is something else */
export const partsOf = (thing) => (isObject(thing) ? Object.entries(thing) : []);
export const itemsOf = (thing) => (Array.isArray(thing) ? thing : []);
/** a whole number from 0 to most, or null if it makes no sense */
const amount = (number, most) => (typeof number === 'number' && number >= 0 && number <= most ? Math.round(number) : null);
const listOf = (ids, belongs) => [...new Set(itemsOf(ids))].filter((id) => typeof id === 'string' && belongs(id));
/** The slot a world belongs to and its name, as the game itself knows them, so that no word from a file ever gets on the screen */
function worldOf(id) {
  const known = WORLDS.get(id);
  if (known) return { ...known, slot: slotOf(known.voyage) };
  const [, sky, name] = ENDLESS_WORLD.exec(id) ?? [];
  return sky ? { name: name[0].toUpperCase() + name.slice(1), voyage: 'endless', slot: slotOf('endless', sky) } : null;
}

const CHECKS = {
  logbook(book) {
    const clean = { worlds: {}, animals: {}, phenomena: {} };
    for (const [id] of partsOf(book.worlds)) {
      const world = worldOf(id);
      if (world) clean.worlds[id] = { name: world.name, voyage: world.voyage };
    }
    for (const [id, exchanges] of partsOf(book.animals)) {
      const n = amount(exchanges, MOST.exchanges);
      if (n !== null && SPECIES_IDS.includes(id)) clean.animals[id] = n;
    }
    for (const [id] of partsOf(book.phenomena)) if (SIGHTS.has(id) || ENDLESS_SIGHT.test(id)) clean.phenomena[id] = true;
    return clean;
  },
  /** only of those that look after their young */
  calves(all) {
    const clean = {};
    for (const [species, calf] of partsOf(all)) {
      if (!SPECIES_IDS.includes(species) || !SPECIES[species].young || !isObject(calf)) continue;
      const { age, number, waits } = calf;
      const makesSense = typeof age === 'number' && age >= 0 && age <= 1 && Number.isInteger(number) && number > 0 && number <= MOST.calves;
      if (!makesSense) continue;
      const left = amount(waits, MOST.waits);
      clean[species] = left === null ? { age, number } : { age, number, waits: left };
    }
    return clean;
  },
  last({ voyage, seed, species }) {
    const isSky = Number.isInteger(seed) && seed > 0 && seed <= MOST.sky;
    if (voyage === 'endless' ? !isSky : !Object.keys(VOYAGES).includes(voyage)) return null;
    return { voyage, seed: isSky ? seed : 1, species: SPECIES_IDS.includes(species) ? species : 'humpback' };
  },
  /** the settings that travel with the save. Those that belong to this device stand in STAYS_HERE */
  prefs(prefs) {
    const clean = {};
    for (const key of ['sound', 'invert', 'calm']) if (typeof prefs[key] === 'boolean') clean[key] = prefs[key];
    return clean;
  },
};
/** settings that go into no file, because they belong to this device */
export const STAYS_HERE = ['saveFile', 'volumes', 'quality', 'graphics', 'brightness', 'limit', 'rate']; // what fits one device would not fit another

function checkVoyage(slot, { awake, visited, half, heard, krill, seconds, finished, again }) {
  const isHere = (id) => worldOf(id)?.slot === slot;
  const worlds = (ids) => listOf(ids, isHere).slice(0, MOST.worlds);
  const woken = worlds(awake);
  const isHalf = (share) => typeof share === 'number' && share > 0 && share < 1;
  const others = worlds(partsOf(half).map(([id]) => id)).filter((id) => isHalf(half[id]) && !woken.includes(id));
  return recordOf({
    awake: woken,
    visited: worlds(visited),
    half: Object.fromEntries(others.map((id) => [id, half[id]])),
    heard: listOf(heard, (id) => isHere(id) || SIGHTS.has(id) || ENDLESS_SIGHT.test(id)).slice(0, MOST.worlds),
    krill: amount(krill, MOST.krill) ?? 0,
    seconds: amount(seconds, MOST.seconds) ?? 0,
    finished: finished === true,
    again: amount(again, MOST.again) ?? 0,
  });
}

/** is this the key of what is saved of a voyage? */
export const isVoyage = (key) => VOYAGE.test(key);
/** is this the key of something that belongs into a save file? */
export const isEntry = (key) => key === 'lessons' || isVoyage(key) || Object.hasOwn(CHECKS, key);
/**
 * Takes over only what the game knows and what makes sense. Everything else is left out without a word
 * @returns {Entries}
 */
export function check(entries) {
  const clean = {};
  for (const [key, value] of partsOf(entries)) {
    if (key === 'lessons') clean.lessons = listOf(value, (id) => Object.keys(texts.lessons).includes(id));
    else if (isEntry(key) && isObject(value)) {
      const good = isVoyage(key) ? checkVoyage(key, value) : CHECKS[key](value);
      if (good) clean[key] = good;
    }
  }
  return clean;
}
