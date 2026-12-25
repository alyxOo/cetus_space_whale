// The skins. Each animal gets a picture of its own, painted once on the graphics card: `relief` is the height of the skin and the same for a whole species,
// `colour` differs from animal to animal and depends only on its seed. What is painted stands in life/species/, what with in skins/kit.js.
import * as THREE from 'three';
import { compilePasses, drawPass, FLAT } from '../render/bake.js';
import { attribute } from '../render/material.js';
import { byTier, device, renderer } from '../render/stage.js';
import { brushOf, dip } from './skins/brush.js';
import { BODIES } from './species/index.js';

/** @typedef {import('./anatomy.js').Shape} Shape */

/** how wide the pictures are at the quality that is set now. The relief is shared by a species, the colour belongs to one animal */
const CLOSE = () => ({ relief: byTier(1024, 2048, 2048), colour: byTier(1024, 1024, 2048) });
const WIDTHS = {
  high: CLOSE,
  mid: CLOSE,
  low: () => ({ relief: byTier(512, 512, 1024), colour: byTier(256, 512, 512) }),
  /** for the animal in the middle of the screen */
  largest: () => ({ relief: byTier(2048, 4096, 4096), colour: byTier(2048, 4096, 4096) }),
};
/**
 * How wide the two pictures of an animal are to be
 * @param {'high' | 'mid' | 'low'} detail
 * @param {number} young  1 for a newborn .. 0 for a grown one. Small animals need fewer pixels
 * @param {number | true} [wish]  a width for both, or true for the largest
 */
export function skinWidths(detail, young, wish) {
  const { relief, colour } = wish === true ? WIDTHS.largest() : wish ? { relief: wish, colour: wish } : WIDTHS[detail]();
  const share = young > 0.5 ? 0.5 : 1;
  return { relief: relief * share, colour: colour * share };
}

/** builds the brushes of a species ahead of time. Resolves when it can be painted without a wait */
export const prepareSkins = (species) => compilePasses([brushOf(species, 'relief'), brushOf(species, 'colour'), slopes]);

const reliefs = new Map();
/**
 * The relief of a species: xy slope, a how open the place is to the light. It is kept for each width, and so for each quality
 * @param {string} species
 * @param {Shape} shape
 * @param {number} young
 * @param {number} width
 */
export function reliefOf(species, shape, young, width) {
  const key = [species, young, width].join();
  if (!reliefs.has(key)) reliefs.set(key, paintRelief(species, shape, young, width));
  return reliefs.get(key);
}

function paintRelief(species, shape, young, width) {
  const raw = createPicture(width, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, anisotropy: 1 });
  unroll(shape.geometry, dip(species, 'relief', { shape, seed: 1, young, height: width / 2 }), raw, { wash: [0, 1, 1, 0] });
  const target = createPicture(width);
  slopes.uniforms.uHeight.value = raw.texture;
  slopes.uniforms.uPixel.value.set(1 / width, 2 / width);
  drawPass(slopes, target);
  renderer.setRenderTarget(null);
  raw.dispose();
  return target.texture;
}

/**
 * The colours of one animal: rgb the square root of the colour, a how rough it is
 * @param {string} species
 * @param {Shape} shape
 * @param {number} seed
 * @param {number} young
 * @param {number} width
 */
export function paintSkin(species, shape, seed, young, width) {
  const { wash, belly, over } = BODIES[species].skin;
  const target = createPicture(width);
  const brush = dip(species, 'colour', { shape, seed, young, height: width / 2 });
  unroll(shape.geometry, brush, target, { wash: [...wash, 0.45], belly: [...belly, 0.45], over: over && [...over, 0.45] });
  renderer.setRenderTarget(null);
  return target;
}

const createPicture = (width, options) =>
  new THREE.WebGLRenderTarget(width, width / 2, {
    format: THREE.RGBAFormat,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
    anisotropy: device.anisotropy,
    depthBuffer: false,
    ...options,
  });

const table = new THREE.Scene();
const eye = new THREE.Camera();
const sheet = new THREE.Mesh(new THREE.BufferGeometry());
sheet.frustumCulled = false;
sheet.geometry.setAttribute('position', attribute([0, 0, 0], 3));
table.add(sheet);
/** Draws a body flat onto its own skin picture. wash, belly, over: see Skin in skins/kit.js, here with alpha */
function unroll(geometry, brush, target, { wash, belly = wash, over = null }) {
  sheet.geometry = geometry;
  sheet.material = brush;
  // what lies between the charts shines through at their edges from afar, so it gets the colour of its neighbours
  const { width, height } = target;
  target.scissorTest = true;
  for (const [y, h, [r, g, b, a]] of [
    [0, height * 0.7405, belly],
    [height * 0.7405, height * 0.2595, wash],
    ...(over ? [[height * 0.3675, height * 0.373, over]] : []),
  ]) {
    target.scissor.set(0, y, width, h);
    renderer.setRenderTarget(target);
    renderer.setClearColor(new THREE.Color(r, g, b).multiplyScalar(1 / (a || 1)), a); // three.js multiplies by alpha
    renderer.clear();
  }
  target.scissorTest = false;
  renderer.setRenderTarget(target);
  renderer.render(table, eye);
  renderer.setClearColor(0x000000, 1);
}

/** turns heights into slopes, and looks around how much of the sky a place sees */
const slopes = new THREE.ShaderMaterial({
  uniforms: { uHeight: { value: null }, uPixel: { value: new THREE.Vector2() } },
  vertexShader: FLAT,
  fragmentShader: `
    varying vec2 vU;
    uniform sampler2D uHeight;
    uniform vec2 uPixel;
    vec4 c;
    float h(float x,float y){
      vec4 t=texture2D(uHeight,vU+uPixel*vec2(x,y));
      return mix(c.r,t.r/max(t.a,.01),step(.6,t.a));} // beyond the edge of a chart nothing is painted
    void main(){
      c=texture2D(uHeight,vU);
      vec2 d=step(.5,c.a)*vec2(h(1.,0.)-h(-1.,0.),h(0.,1.)-h(0.,-1.))/16.*.5/max(c.gb/256.,vec2(.0004));
      float a=0.;
      for(int i=0;i<8;i++){float t=float(i)*.785;a+=h(cos(t)*7.,sin(t)*7.)+h(cos(t)*15.,sin(t)*15.);}
      gl_FragColor=vec4(.5-clamp(d*.42,-.5,.5),0.,clamp(1.+(c.r-a/16.)*2.6,0.,1.));
    }`,
  depthTest: false,
  depthWrite: false,
  blending: THREE.NoBlending,
});
