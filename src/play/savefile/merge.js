// Two states of the game: what one of them has more than the other, and how both become one, so that nobody loses anything by loading.
import { EXCHANGES_FOR_FRIENDSHIP, slotOf } from '../state.js';
import { isVoyage, itemsOf, partsOf } from './check.js';

/** @typedef {import('./check.js').Entries} Entries */

export const union = (a, b) => [...new Set([...itemsOf(a), ...itemsOf(b)])];
/** is voyage a further than voyage b? The finale counts most, then worlds, then time, then what was eaten */
export function isFurther(a, b) {
  const steps = (v) => [v?.finished ? 1 : 0, (v?.awake?.length ?? 0) + (v?.visited?.length ?? 0), v?.seconds ?? 0, v?.krill ?? 0];
  const [x, y] = [steps(a), steps(b)];
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

function mergeLogbooks(a, b) {
  const animals = { ...a.animals };
  for (const [id, n] of partsOf(b.animals)) animals[id] = Math.max(n, animals[id] ?? 0);
  return { worlds: { ...b.worlds, ...a.worlds }, animals, phenomena: { ...b.phenomena, ...a.phenomena } };
}
/** for each species the calf that has come further: a later one, the same one when it is older, or the one whose next sibling comes sooner */
function mergeCalves(a, b) {
  const both = { ...b, ...a };
  for (const [species, calf] of partsOf(b)) {
    const { number = 0, age = 0, waits = Infinity } = a[species] ?? {};
    const steps = [calf.number - number, calf.age - age, waits - (calf.waits ?? Infinity)];
    if (steps.find((step) => step) > 0) both[species] = calf;
  }
  return both;
}
const mergeVoyages = (a, b) => ({
  ...(isFurther(b, a) ? b : a),
  awake: union(a.awake, b.awake),
  visited: union(a.visited, b.visited),
});
/**
 * Whatever was reached on one side stays
 * @param {Entries} here what the browser holds
 * @param {Entries} there what a file holds
 * @returns {Entries}
 */
export function merge(here, there) {
  const both = { ...there, ...here };
  for (const key of Object.keys(here)) {
    const [a, b] = [here[key], there[key]];
    if (!a || !b) continue;
    if (key === 'logbook') both.logbook = mergeLogbooks(a, b);
    else if (key === 'prefs') both.prefs = { ...b, ...a };
    else if (key === 'calves') both.calves = mergeCalves(a, b);
    else if (key === 'lessons') both.lessons = union(a, b);
    else if (key === 'last') {
      // the title goes on with this one
      if (isFurther(there[slotOf(b.voyage, b.seed)], here[slotOf(a.voyage, a.seed)])) both.last = b;
    } else both[key] = mergeVoyages(a, b);
  }
  return both;
}

const STAGES = 4;
/** the quarters of all childhoods of a calf and those before it */
const stagesOf = ({ number = 1, age = 0 } = {}) => (number - 1) * STAGES + Math.floor(age * STAGES);
/**
 * How much a player would miss a change of one entry: 2 a world woke, a friend was made or a voyage was finished, 1 a new find or a calf that has grown
 * by a quarter, 0 the rest
 */
export function weight(key, now, before) {
  if (!now) return 0;
  if (key === 'calves') return partsOf(now).some(([species, calf]) => stagesOf(calf) > stagesOf(before?.[species])) ? 1 : 0;
  if (isVoyage(key)) {
    const woke = itemsOf(now.awake).some((id) => !itemsOf(before?.awake).includes(id));
    return woke || (now.finished && !before?.finished) ? 2 : 0;
  }
  if (key !== 'logbook') return 0;
  const trusts = (book, id) => (book?.animals?.[id] ?? 0) >= EXCHANGES_FOR_FRIENDSHIP;
  if (partsOf(now.animals).some(([id]) => trusts(now, id) && !trusts(before, id))) return 2;
  return partsOf(now).some(([part, finds]) => partsOf(finds).some(([id]) => !Object.hasOwn(before?.[part] ?? {}, id))) ? 1 : 0;
}
/** is there anything in these entries that would be missed if there was nothing but the others? */
export const hasMore = (entries, others = {}) => Object.entries(entries).some(([key, value]) => weight(key, value, others[key]));

/** What a player wants to know about a save. Nobody sleeps in the solar system, so there it counts who was visited */
export function tally(entries) {
  let awake = 0;
  let visited = 0;
  for (const [key, voyage] of Object.entries(entries)) {
    if (key === 'voyage-solar') visited += voyage.visited.length;
    else if (isVoyage(key)) awake += voyage.awake.length;
  }
  const animals = Object.entries(entries.logbook?.animals ?? {});
  return { awake, visited, friends: animals.filter(([id, n]) => id !== 'humpback' && n >= EXCHANGES_FOR_FRIENDSHIP).length };
}
