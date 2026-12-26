// What is going on right now, and the logbook that survives closing the page.
import { store } from '../core/store.js';
import { SPECIES_IDS } from '../data/species.js';

/** the running game. Only play/ modules write to it, the display reads it */
export const state = {
  mode: 'loading', // loading, title, opening, play, paused, finale
  voyage: 'cetus', // cetus, solar, endless
  seed: 1, // which endless sky
  species: 'humpback', // who you are
  auto: false, // the autopilot is on
  helm: false, // you steer for a moment although it is on
  /** the animal swims by itself right now */
  get alone() {
    return state.auto && !state.helm;
  },
  /** it hangs before the sun, because the voyage has not begun */
  get waits() {
    return state.mode === 'title' || state.mode === 'opening';
  },
  song: 0, // percent of a full song
  krill: 0, // how much you have eaten on this voyage, whatever it was. Saved voyages know it by this name
  awake: new Set(), // ids of worlds you woke on this voyage
  visited: new Set(), // ids of worlds you have been close to on this voyage
  half: new Map(), // worlds that have heard a part of a song and still sleep, by their ids: how far they are, 0..1
  heard: new Set(), // ids of worlds and landmarks that have answered a blue whale, before you have been there, see company/calling.js
  seconds: 0, // how long this voyage has lasted
  finished: false, // the finale of this voyage has been seen
  again: 0, // how often this voyage was begun anew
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
const DIGITS = 1e4; // so finely shares are kept
const rounded = (share) => Math.round(share * DIGITS) / DIGITS;
function saveCalves() {
  const list = Object.entries(calves).map(([species, { age, number, waits }]) => {
    const calf = { age: rounded(age), number };
    return [species, waits === undefined ? calf : { ...calf, waits: Math.max(0, Math.round(waits)) }];
  });
  if (list.length) store.set('calves', Object.fromEntries(list));
}

export const isFriend = (species) => species === 'humpback' || (logbook.animals[species] ?? 0) >= EXCHANGES_FOR_FRIENDSHIP;
/** how close a species is to trusting you, 0..1 */
export const trust = (species) => (isFriend(species) ? 1 : (logbook.animals[species] ?? 0) / EXCHANGES_FOR_FRIENDSHIP);
export const friends = () => SPECIES_IDS.filter(isFriend);

/**
 * What is saved of a voyage. awake, visited: ids of worlds. half: how far others are, 0..1. heard: ids of places that have answered a blue whale. again: how often
 * it was begun anew, which gives up everything from before, also on other devices. The last three are left out when there is nothing to say
 * @typedef {{ awake: string[], visited: string[], krill: number, seconds: number, finished: boolean, half?: Record<string, number>, heard?: string[],
 *   again?: number }} SavedVoyage
 */
/** @returns {SavedVoyage} */
export function recordOf({ awake, visited, krill, seconds, finished, half, heard = [], again }) {
  /** @type {SavedVoyage} */
  const record = { awake, visited, krill, seconds, finished };
  if (Object.keys(half).length) record.half = half;
  if (heard.length) record.heard = heard;
  if (again) record.again = again;
  return record;
}

/** each voyage is saved on its own, so you can switch and come back */
export const slotOf = (voyage, seed) => 'voyage-' + voyage + (voyage === 'endless' ? '-' + seed : '');
const slot = () => slotOf(state.voyage, state.seed);
export function saveVoyage() {
  const { awake, visited, half, heard, seconds } = state;
  const shares = Object.fromEntries([...half].map(([id, share]) => [id, rounded(share)]));
  const lists = { awake: [...awake], visited: [...visited], heard: [...heard] };
  store.set(slot(), recordOf({ ...state, ...lists, half: shares, seconds: Math.round(seconds) }));
  store.set('last', { voyage: state.voyage, seed: state.seed, species: state.species });
  saveCalves();
}
function readVoyage() {
  const old = store.get(slot());
  if (!old) return false;
  const { awake, visited, half = {}, heard = [], again = 0 } = old;
  const places = { awake: new Set(awake), visited: new Set(visited), half: new Map(Object.entries(half)), heard: new Set(heard) };
  Object.assign(state, { ...old, ...places, again });
  return true;
}
export function loadVoyage(voyage, seed = 1) {
  const nothing = { song: 0, krill: 0, awake: new Set(), visited: new Set(), half: new Map(), heard: new Set() };
  Object.assign(state, { voyage, seed, ...nothing, seconds: 0, finished: false, again: 0 });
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
  const { again = 0 } = store.get(slot()) ?? {};
  store.remove(slot());
  loadVoyage(state.voyage, state.seed);
  state.again = again + 1;
  saveVoyage(); // or the next save from another device would bring back what you have just given up
}
export const lastVoyage = () => store.get('last');
