// What the page knows about the voyage that is loaded: its worlds, where you are in it, how far you have come.
import { max, round } from '../../core/math.js';
import { state } from '../state.js';

/** the voyage that is loaded and where you are in it. menus.setVoyage() and hud.update() keep it fresh */
export const here = { voyage: null, phenomena: [], position: null, forward: null };

export const isSleeper = (body, voyage) => body.sleeps ?? voyage.id !== 'solar';
/** How many worlds of a voyage are done. Where worlds sleep, waking them counts, elsewhere it is enough to have been there */
export function countWorlds(voyage, { awake, visited } = /** @type {{ awake: Set<string>, visited: Set<string> }} */ (state)) {
  const sleepers = voyage.bodies.filter((body) => isSleeper(body, voyage));
  const list = sleepers.length ? sleepers : voyage.bodies;
  const found = sleepers.length ? awake : visited;
  return { done: list.filter((body) => found.has(body.id)).length, total: list.length };
}

/** units from where you are to the edge of a place, as the display counts them too. 0 if nobody knows */
export const farTo = ({ position, radius }) => (here.position && position ? max(0, here.position.distanceTo(position) - radius) : 0);

const FATHOM = 1.83 / 1.1; // units. The game counts in units of 1.1 metres and shows fathoms
/** a distance as a rounded number of fathoms: 2 digits count, so that it does not flicker */
export function roundFar(units) {
  const fathoms = units / FATHOM;
  const step = 10 ** max(0, Math.floor(Math.log10(max(1, fathoms))) - 1);
  return round(fathoms / step) * step;
}
