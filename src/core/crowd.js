// Crowds of small swimming bodies, thousands of them, each one for itself: who is close to whom, how a nose turns, and that no two bodies ever touch.
// Everything stands in plain columns of numbers, so a step costs little and leaves no garbage. Pure maths without drawing, so it can be tested.
//
// A crowd moves in small even steps of its own, about thirty a second. In between the shader lets every body glide from its last place to the next
// one, see PLACE. So it swims the same on a slow and on a fast machine, and a fast machine does not work more.
//
// One step, as life/school.js does it: look() at the neighbours, set the wishes, swimOn(), part(). show() hands the crowd over to the shader.
export { look } from './crowd/look.js';
export { between, part } from './crowd/part.js';
export { PLACE, show, STRIDE } from './crowd/show.js';
export { leanIn, swimOn, turnNose } from './crowd/swim.js';

/**
 * How bodies of one kind swim. What the numbers mean stands at the kinds, in life/school/habits.js. drag: how quickly it slows down
 * @typedef {{ size: number, wide: number, high: number, speed: number, dash: number, turn: number, beat: number, pulses?: boolean, drag?: number,
 *   sight: number, beside: number, before: number, together: number }} Habit
 */
/** @typedef {ReturnType<typeof createCrowd>} Crowd */

/** Room for `most` bodies, the first n of them are there. Each column holds one number for every body */
export function createCrowd(most) {
  const column = () => new Float32Array(most);
  return {
    n: most,
    most,
    pairs: new Uint16Array(most * 24), // who could touch whom before the next look, two numbers for each pair
    touching: 0, // so many numbers of `pairs` count
    ...{ x: column(), y: column(), z: column() }, // place, seen from a point nearby that others know exactly
    ...{ hx: column(), hy: column(), hz: column() }, // where the nose points
    ...{ tx: column(), ty: column(), tz: column() }, // how the nose turns, per second
    ...{ mx: column(), my: column(), mz: column() }, // how it moved in the last step, per second
    ...{ wx: column(), wy: column(), wz: column() }, // where it wants to go
    ...{ sx: column(), sy: column(), sz: column() }, // what its neighbours make it want
    ...{ fx: column(), fy: column(), fz: column() }, // away from something large
    ...{ ax: column(), ay: column(), az: column() }, // its own will: the spot it holds, or how it strays
    want: column(), // the speed it would like, in units a second
    speed: column(), // the speed it has
    size: column(), // its length in units
    seed: column(), // 0..1, decides about size, colour and character
    pace: column(), // how fast it likes to swim, compared with the others
    push: column(), // above 1 it pushes off, below it glides
    left: column(), // seconds until it decides anew
    beat: column(), // phase of its tail beat
    stroke: column(), // how strongly it beats
    extra: column(), // free for whoever needs one more number: how a body is turned about its axis, or how far it is grown
    fear: column(), // 0..1
  };
}
const COLUMNS = Object.entries(createCrowd(1)).flatMap(([name, value]) => (value instanceof Float32Array ? [name] : []));
/** one body takes the place of another in the columns */
export function moveOver(from, a, to, b) {
  for (const name of COLUMNS) to[name][b] = from[name][a];
}
