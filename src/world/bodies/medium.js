// What one swims in on a world: the water of its sea, the oil of its lakes, the water below its ice or the clouds of a giant. Its colours in the light and in
// the deep, how far one sees in there, and what lies on the floor. All of it comes from the six colours of that world, so that it fits what is seen from above.
import { Vector4 } from 'three';
import { clamp, linear, max, min, v3 } from '../../core/math.js';

/** @typedef {import('three').Vector3} Vector3 */
/**
 * top, dark: the water in the light and in the deep. glow: what shines there at night. sand, rock, growth: the floor. bright: how light the water is just
 * below the surface. far: units that one sees, for each unit of depth
 * @typedef {{ top: Vector3, dark: Vector3, glow: Vector3, sand: Vector3, rock: Vector3, growth: Vector3, bright?: number, far?: number }} Tones
 */

const mix = (a, b, share) => v3().lerpVectors(a, b, share);
const SHELLS = linear('#d8c4a4'); // sand is made of shells everywhere
const LIVING = linear('#38b6e8'); // the light of what lives below ice whose cracks do not shine by themselves. Only the vents on the floor are warm

/** by the recipe of the ground, see world/surfaces/. ink: its six colours @type {Record<string, (ink: Vector3[]) => Tones>} */
const TONES = {
  ocean: (ink) => ({ top: ink[0], dark: ink[1], glow: ink[0], sand: mix(ink[3], ink[5], 0.45), rock: ink[4], growth: ink[2] }),
  eyeball: (ink) => ({ top: ink[0], dark: ink[1], glow: ink[5], sand: mix(ink[3], SHELLS, 0.3), rock: ink[2], growth: ink[4] }),
  forest: (ink) => ({ top: ink[0], dark: ink[1], glow: ink[5], sand: mix(ink[4], SHELLS, 0.4), rock: ink[2], growth: ink[3], far: 0.75 }),
  reef: (ink) => ({ top: ink[0], dark: ink[1], glow: ink[0], sand: mix(SHELLS, ink[2], 0.3), rock: ink[4], growth: ink[5], far: 1.05 }),
  // oil: nobody sees far in there, and what light there is turns amber
  haze: (ink) => ({
    top: mix(ink[3], ink[4], 0.3),
    dark: ink[0],
    glow: ink[3],
    sand: ink[2],
    rock: ink[0],
    growth: ink[4],
    bright: 0.3,
    far: 0.42,
  }),
  // the sea under the ice. No sun ever gets there
  ice: (ink) => ({
    top: ink[5],
    dark: mix(ink[5], v3(), 0.93),
    glow: strongest(ink[3]) > 0.1 ? ink[3] : LIVING,
    sand: mix(ink[1], ink[5], 0.5),
    rock: ink[0],
    growth: ink[4],
    bright: 0.08,
    far: 0.8,
  }),
};
const BRIGHT = 0.2; // how light water is just below the surface, unless the table says otherwise. 1 is a white wall in the sun
const FAR = { of: 0.62, least: 46, most: 150 }; // how far one sees for each unit of depth, and in units: from there a third of the light arrives
const DIM = 0.4; // of the depth. So far down a third of the light is left
const PICKY = 1.5; // how much sooner the colours get lost that this water does not have
const SHINES = 0.045; // how strongly the water glows by itself at night

const strongest = ({ x, y, z }) => max(x, y, z, 1e-4);

/** a photograph brings its own colours, and the ink only tints it. The recipe that stands in for it has all six */
const lookOf = (spec) => (spec.map && spec.fallback ? spec.fallback : spec);

/** spec: the description of the world. deep: how deep its sea is, in units */
export function createMedium(spec, deep) {
  const { surface, ink } = lookOf(spec);
  const { top, dark, glow, sand, rock, growth, bright = BRIGHT, far = FAR.of } = (TONES[surface] ?? TONES.ice)(ink.map(linear));
  const see = clamp(deep * far, min(FAR.least, deep * 1.2), FAR.most);
  const most = strongest(top);
  const lost = (part) => (1 + PICKY * (1 - part / most)) / see;
  return {
    top: top.clone().multiplyScalar(bright / most),
    dark: dark.clone(),
    glow: glow.clone().multiplyScalar(SHINES / strongest(glow)),
    thick: v3(lost(top.x), lost(top.y), lost(top.z)),
    fade: v3(2.2, 1.3, 0.85).divideScalar(deep * DIM), // blue light gets down farthest
    /** for the shader of the floor: sand, rock, what grows on it, and what glows at night */
    uniforms: { uFloor: { value: [sand, rock, growth, glow] } },
  };
}

/**
 * The clouds of giants, by the recipe of their ground. veils: the colours of the great storms and of the high veils, instead of the last two. glow: the light
 * from the deep, shines: how strong it is
 * @type {Record<string, (ink: Vector3[]) => { veils?: Vector3[], glow: Vector3, shines: number }>}
 */
const CLOUDS = {
  storms: (ink) => ({ glow: mix(ink[4], ink[2], 0.4), shines: 0.5 }),
  bands: (ink) => ({ glow: mix(ink[4], ink[2], 0.3), shines: 0.42 }),
  // so close to its star that it glows from below
  ember: (ink) => ({ veils: [ink[3], ink[3]], glow: mix(ink[4], ink[5], 0.25), shines: 1.5 }),
  // dark glass, and the colours of a soap bubble in it
  opal: (ink) => ({ veils: [ink[4], ink[5]], glow: mix(ink[3], ink[4], 0.45), shines: 0.75 }),
};

/** What fills the clouds of a giant, see render/fog.js @returns {{ clouds: import('../../render/fog.js').Clouds }} */
export function createCloudMedium(spec) {
  const { surface, ink: colours } = lookOf(spec);
  const ink = colours.map(linear);
  const { veils = ink.slice(4), glow, shines } = (CLOUDS[surface] ?? CLOUDS.bands)(ink);
  return { clouds: { ink: [...ink.slice(0, 4), ...veils], glow: glow.clone(), shines, flash: new Vector4(0, 0, 0, 0), grown: 0 } };
}
