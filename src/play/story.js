// The story of a voyage: the worlds that have to be found or woken, when one of them is done, and how much of a song it takes to wake it.
import { FULL_SIZE } from '../config.js';
import { clamp } from '../core/math.js';
import { state } from './state.js';

/** a place is a world or a landmark, and only worlds can be awake */
export const isWorld = (place) => 'wake' in place;
/** the worlds that tell the story, in its order */
export const storyOf = ({ voyage, bodies }) => voyage.main.map((id) => bodies.find((body) => body.id === id)).filter(Boolean);
/** a world is done when it is awake. For those that never sleep a visit is enough */
export const isDone = (world) => (world.sleeps ? world.awake : state.visited.has(world.id));

/** how much of a full song it takes to wake a world, 0..1 */
export const effortOf = (world) => clamp(world.radius / FULL_SIZE, 0.35, 1);
/** percent of a full song that a place still needs, 0 for everything that does not sleep */
export const songFor = (place) => (place.sleeps && !place.awake ? (1 - place.wake) * 100 * effortOf(place) : 0);
