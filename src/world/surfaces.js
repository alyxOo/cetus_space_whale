// What the ground of a world is made of. Every recipe paints a cube map once and then colours it anew in every frame.
// The recipes stand in surfaces/, one file for each family. A new kind of ground is one more entry in one of them.
import { GAS } from './surfaces/gas.js';
import { ICE } from './surfaces/ice.js';
import { LAND } from './surfaces/land.js';
import { PHOTOGRAPHED } from './surfaces/photographed.js';
import { SEAS } from './surfaces/seas.js';

/**
 * What a ground is made of, for whoever touches it: what flies up, how it sounds and what stays behind
 * @typedef {'water' | 'earth' | 'leaves' | 'sand' | 'dust' | 'ash' | 'salt' | 'snow' | 'ice' | 'crystal' | 'metal' | 'gas' | 'fire'} Stuff
 */

/**
 * One kind of ground.
 *
 * `paint`: shader code with two functions, p is a direction in the space of the world.
 *   rise(p) gives the height as a share of the radius. Gas has no ground and does without.
 *   look(p, h) gives red and alpha of the cube map, h is the height at p. Red is the height once more, packed with HIGH() so that coasts stay sharp: 0.5 is
 *   the sea or the plain. For gas it is only a tone. Alpha is a mask with a meaning of its own. Green and blue are the slopes, they come by themselves.
 *   Below a sea green makes the depth finer instead.
 *   At hand: uMix, the four knobs of the recipe, uSeed (render/glsl.js), which picks another world, uEye, the direction of its star when it was made,
 *   the slow noise of render/glsl.js and what stands in surfaces/patterns.js. Loops run to a multiple of uOnce, see PAINT in render/glsl.js.
 *
 * `colour`: shader code that fills alb, rough, gloss and glow (own light) from m (the painted point), e (its height, -1 to 1), P (its direction) and uInk[6].
 *   Also at hand: grit (fine noise around 0.5), night (1 on the dark side), ndv (1 where you look straight down), close (1 right in front of you),
 *   s and fine (slopes).
 *
 * @typedef {object} Recipe
 * @property {string} paint
 * @property {string} colour
 * @property {number[]} mix the four knobs, for worlds that do not bring their own
 * @property {boolean} [gas] there is no ground, only clouds all the way down
 * @property {number} [lift] how high the highest peaks stand, as a share of the radius
 * @property {Stuff} stuff what one touches on it. Over open water that is always water
 * @property {boolean} [sea] everything below 0.5 is flat water
 * @property {number} [deep] how deep the sea is where it is deepest, or how far one gets into the clouds of a gas, as a share of the radius
 * @property {boolean} [shell] a sea lies under the ground, and whoever breaks through the ice gets into it
 * @property {false | 'mask' | 'noise' | 'map'} [clouds] 'mask' takes them from the alpha channel, 'noise' makes them up while drawing, 'map' has a photograph
 * @property {number} [cover] how much of the sky they cover
 * @property {boolean} [map] wears the photograph of a real planet
 * @property {boolean} [only] made for one single world
 * @property {boolean} [still] one side always faces the star, so the world does not turn
 */

/** @type {Record<string, Recipe>} */
export const SURFACES = { ...SEAS, ...LAND, ...ICE, ...GAS, ...PHOTOGRAPHED };

/** the recipes for invented worlds, that is without photographs and without Pluto */
export const SURFACE_IDS = Object.keys(SURFACES).filter((id) => !SURFACES[id].map && !SURFACES[id].only);

const HEAD = `
#define RAISED .05
uniform float uStep;uniform vec4 uMix;uniform vec3 uEye;
float HIGH(float x){x=clamp(x,-1.,1.);return .5+.5*sign(x)*sqrt(abs(x));}
`;
// Slopes from three heights: here, a little to the side and a little ahead. In a loop, so that the compiler sees rise() only once
const EARTHY = `
vec4 paint(vec3 d){
  vec3 t=normalize(cross(vec3(0.,1.,0.),d)+1e-5),b=cross(d,t),h=vec3(0.);
  for(int i=0;i<3*uOnce;i++)h+=rise(i==0?d:normalize(d+(i==1?t:b)*uStep))*vec3(i==0,i==1,i==2);
  vec2 l=look(d,h.x);
  vec4 o=vec4(l.x,.5+.5*clamp((h.yz-h.x)/uStep,-1.,1.),l.y);
#ifdef OPEN_SEA
  // Water is flat and needs no slopes. A byte is too coarse for the floor below it, which would look like stairs, so green holds what red has lost
  if(l.x<.498){o.r=floor(l.x*255.+.5)/255.;o.g=.5+(l.x-o.r)*255.;}
#endif
  return o;
}`;
// gas: slopes from the tone, so that the bands look a little RAISED
const GASSY = `
vec4 paint(vec3 d){
  vec3 t=normalize(cross(vec3(0.,1.,0.),d)+1e-5),b=cross(d,t),h=vec3(0.);float e=uStep*1.5,mask=0.;
  for(int i=0;i<3*uOnce;i++){vec2 l=look(i==0?d:normalize(d+(i==1?t:b)*e),0.);h+=l.x*vec3(i==0,i==1,i==2);if(i==0)mask=l.y;}
  return vec4(h.x,.5+.5*clamp((h.yz-h.x)/e*RAISED,-1.,1.),mask);
}
float rise(vec3 p){return 0.;}`;

/** everything startCube() needs to paint a recipe */
export const paintCode = (id) => {
  const { paint, gas, sea } = SURFACES[id];
  return (sea ? '\n#define OPEN_SEA\n' : '') + HEAD + paint + (gas ? GASSY : EARTHY);
};
