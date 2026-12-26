// The colours of what flies up from a ground, from the ink of its world, so that it fits what lies there.
import { linear, max, v3 } from '../../../core/math.js';
import { groundOf } from '../../../life/homes.js';

/**
 * Which of the six inks a recipe in world/surfaces/ paints its ground with: the usual colour, one that is mixed in, and what glows in it. A number is an ink,
 * a text a colour of its own
 * @type {Record<string, [number | string, number | string, number | string]>}
 */
const PAINTS = {
  ocean: [3, 2, '#ffb060'],
  forest: [3, 2, 5],
  haze: [3, 2, 5],
  reef: ['#e2d2b4', 3, 5],
  eyeball: [3, 2, 5],
  ice: [1, 0, 4],
  heart: [2, 1, '#c8d8ff'],
  city: [1, 0, 2],
  lava: [1, 0, 4],
  craters: [2, 1, 4],
  dunes: [0, 1, 5],
  crystal: [1, 5, 4],
  salt: [4, '#efe6ea', 2],
};
const GASES = [2, 1, 4]; // the clouds of giants
/** what is the same on every world */
const OWN = {
  water: ['#c4e4ee', '#8fc4d4', '#c4e4ee'],
  metal: ['#8a8c98', '#50525e', '#ffb050'],
  snow: ['#eef2fa', '#c8d4ea', '#dfe8ff'],
  fire: [1, 0, 2],
};
const EMBERS = ['#54464e', '#2c2228', 1]; // a star that sleeps: ash, and what still glows below it
const GREY = v3(0.25, 0.45, 0.3);

/**
 * a colour as it looks on a world that sleeps, see bodies/ground.js
 * @param {import('three').Vector3} colour
 */
function frozen(colour) {
  const grey = colour.dot(GREY) ** 0.8 * 0.72 + 0.03;
  return colour
    .set(0.46, 0.54, 0.76)
    .multiplyScalar(grey)
    .multiply(v3(0.24, 0.36, 0.56));
}

/** the same for the floor of a sea: its sand, its rocks and what glows down there, see bodies/medium.js */
const floorOf = ({ medium }) => [0, 1, 3].map((i) => medium.uniforms.uFloor.value[i].clone());

const kept = new WeakMap(); // by world. A name alone comes again in other endless skies
/**
 * what flies up from this ground of a world: its usual colour, one that is mixed in, and what glows. Linear light. shines: how much the ground lights it from
 * below at night. Real worlds are dark then
 * @param {import('../../../world/bodies/record.js').Body} body
 * @param {import('../../../world/surfaces.js').Stuff | 'floor'} stuff  floor: that of a sea
 * @returns {{ usual: import('three').Vector3, other: import('three').Vector3, glow: import('three').Vector3, shines: number }}
 */
export function tonesOf(body, stuff) {
  const sleeps = body.wake < 0.5;
  if (!kept.has(body.spec)) kept.set(body.spec, {});
  return (kept.get(body.spec)[[stuff, sleeps].join()] ??= mix(body, stuff, sleeps));
}
function mix(body, stuff, sleeps) {
  // a real planet wears a photograph. The ink of the ground that stands in for it is close to its colours
  const ink = body.spec.fallback?.ink ?? body.spec.ink ?? [];
  const isEmbers = sleeps && body.kind === 'star';
  const paints = isEmbers ? EMBERS : (OWN[stuff] ?? PAINTS[groundOf(body)] ?? GASES);
  const colourOf = (paint) => linear(typeof paint === 'number' ? (ink[paint] ?? ink[1] ?? '#a09890') : paint);
  const [usual, other, glow] = stuff === 'floor' ? floorOf(body) : paints.map(colourOf);
  // nothing is so dark that it could not be seen against the ground that it comes from
  for (const colour of [usual, other]) colour.multiplyScalar(max(1, 0.05 / max(colour.x, colour.y, colour.z, 1e-3)));
  if (sleeps && !isEmbers) for (const colour of [usual, other, glow]) frozen(colour);
  return { usual, other, glow, shines: sleeps || body.spec.map || body.spec.fallback ? 0 : 1 };
}
