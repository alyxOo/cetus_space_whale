// What is going on right now, and the logbook that survives closing the page.
import { store } from '../core/store.js';
import { SPECIES_IDS } from '../data/species.js';

/** the running game. Only play/ modules write to it, the display reads it */
export const state = {
  mode: 'loading', // loading, title, play, paused, finale
  voyage: 'cetus', // cetus, solar, endless
  seed: 1, // which endless sky
  species: 'humpback', // who you are
  auto: false, // the autopilot is on
  helm: false, // you steer for a moment although it is on
  /** the animal swims by itself right now */
  get alone() {
    return state.auto && !state.helm;
  },
  song: 0, // percent of a full song
  krill: 0, // how much you have eaten on this voyage, whatever it was. Saved voyages know it by this name
  awake: new Set(), // ids of worlds you woke on this voyage
  visited: new Set(), // ids of worlds you have been close to on this voyage
  seconds: 0, // how long this voyage has lasted
  finished: false, // the finale of this voyage has been seen
};

export const EXCHANGES_FOR_FRIENDSHIP = 3;
/**
 * Everything ever found, by its id. animals: how many calls were exchanged with each species
 * @typedef {{ worlds: Record<string, { name: string, voyage: string }>, animals: Record<string, number>, phenomena: Record<string, true> }} Logbook
 */
const saved = store.get('logbook') ?? {};
/** @type {Logbook} */
export const logbook = { worlds: saved.worlds ?? {}, animals: saved.animals ?? {}, phenomena: saved.phenomena ?? {} };
const save = () => store.set('logbook', logbook);

/** true if this is new */
export function noteWorld(body, voyage) {
  if (logbook.worlds[body.id]) return false;
  logbook.worlds[body.id] = { name: body.name, voyage };
  save();
  return true;
}
export function notePhenomenon(id) {
  if (logbook.phenomena[id]) return false;
  logbook.phenomena[id] = true;
  save();
  return true;
}
/** you met a species for the first time: true if this is new */
export function noteMeeting(species) {
  if (species in logbook.animals) return false;
  logbook.animals[species] = 0;
  save();
  return true;
}
/** one more exchange of calls. Returns 'friend' at the moment the species trusts you, from then on you can swim as one of them */
export function noteExchange(species) {
  const before = logbook.animals[species] ?? 0;
  logbook.animals[species] = before + 1;
  save();
  return before + 1 === EXCHANGES_FOR_FRIENDSHIP ? 'friend' : 'heard';
}

/**
 * The calf of every species that you have been, see rules/childhood.js. age: 0 just born .. 1 grown. number: which of your young it is. waits: once it is
 * grown, how many seconds of swimming until the next one is born
 * @typedef {Record<string, { age: number, number: number, waits?: number }>} Calves
 */
/** @type {Calves} */
export const calves = store.get('calves') ?? {};
const DIGITS = 1e4; // so finely the age of a calf is kept
function saveCalves() {
  const list = Object.entries(calves).map(([species, { age, number, waits }]) => {
    const calf = { age: Math.round(age * DIGITS) / DIGITS, number };
    return [species, waits === undefined ? calf : { ...calf, waits: Math.max(0, Math.round(waits)) }];
  });
  if (list.length) store.set('calves', Object.fromEntries(list));
}

export const isFriend = (species) => species === 'humpback' || (logbook.animals[species] ?? 0) >= EXCHANGES_FOR_FRIENDSHIP;
/** how close a species is to trusting you, 0..1 */
export const trust = (species) => (isFriend(species) ? 1 : (logbook.animals[species] ?? 0) / EXCHANGES_FOR_FRIENDSHIP);
export const friends = () => SPECIES_IDS.filter(isFriend);

/**
 * What is saved of a voyage. awake, visited: ids of worlds
 * @typedef {{ awake: string[], visited: string[], krill: number, seconds: number, finished: boolean }} SavedVoyage
 */

/** each voyage is saved on its own, so you can switch and come back */
export const slotOf = (voyage, seed) => 'voyage-' + voyage + (voyage === 'endless' ? '-' + seed : '');
const slot = () => slotOf(state.voyage, state.seed);
export function saveVoyage() {
  store.set(slot(), {
    awake: [...state.awake],
    visited: [...state.visited],
    krill: state.krill,
    seconds: Math.round(state.seconds),
    finished: state.finished,
  });
  store.set('last', { voyage: state.voyage, seed: state.seed, species: state.species });
  saveCalves();
}
function readVoyage() {
  const old = store.get(slot());
  if (old) Object.assign(state, { ...old, awake: new Set(old.awake), visited: new Set(old.visited) });
  return !!old;
}
export function loadVoyage(voyage, seed = 1) {
  Object.assign(state, { voyage, seed, song: 0, krill: 0, awake: new Set(), visited: new Set(), seconds: 0, finished: false });
  return readVoyage();
}
/** a save file has brought more into the store: the logbook, the calves and the voyage in memory follow */
export function takeIn() {
  const found = store.get('logbook') ?? {};
  for (const part of Object.keys(logbook)) Object.assign(logbook[part], found[part]);
  Object.assign(calves, store.get('calves'));
  readVoyage();
}
export function resetVoyage() {
  store.remove(slot());
  loadVoyage(state.voyage, state.seed);
}
export const lastVoyage = () => store.get('last');
