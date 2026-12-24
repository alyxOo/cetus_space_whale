// The brushes that paint a skin flat onto its picture: one for the relief, one for the colours. Each is made of the snippets of a species and dipped into the
// numbers of one animal.
import * as THREE from 'three';
import { v3 } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { createMaterial } from '../../render/material.js';
import { LIPS, UNDERSIDES } from '../anatomy/parts.js';
import { createSkin } from '../anatomy/surface.js';
import { BODIES } from '../species/index.js';
import { KIT } from './kit.js';

/** @typedef {import('../anatomy.js').Shape} Shape */
/** @typedef {'relief' | 'colour'} Stroke */

const VERTEX = `
  attribute vec4 aI;
  attribute vec3 aB;
  uniform float uInverse;
  uniform vec2 uRim,uLips;
  varying vec3 vL,vB;
  varying vec4 vI;
  void main(){
    vec3 p=position*uInverse;
    vL=vec3(aI.x>.5&&aI.x<2.5?abs(p.x):p.x,p.yz);
    vI=aI;
    vB=aB;
    // every part is painted a little beyond its edges, or the colour between the parts would shine through there
    vec2 q=uv;
    if(aI.x<.5&&uLips.x<0.)q.y+=(step(aI.w,.001)-step(.999,aI.w))*uRim.y;
    else if(aI.x<.5){float lip=uv.y<.4?uLips.x:uLips.y;if(abs(uv.y-lip)<.002)q.y=lip;}
    float past=step(.999,aI.w)-step(aI.w,.001);
    if(aI.x>.5&&aI.x<2.5)q.y+=past*uRim.y;
    else if(aI.x>2.5&&aI.x<3.5||aI.x>10.5&&aI.x<11.5)q.x+=past*uRim.x;
    gl_Position=vec4(q*2.-1.,0.,1.);
  }`;

/**
 * Where a fin flows out of the body its skin is painted twice: first as what the place is, and then, as far as vB.z says, as the body next to it.
 * vB holds its place there. One coat fades into the other
 */
const twoCoats = ({ before, coat, blend, after }) => `
  void main(){
    vec3 p=vL;
    float young=uBody.w,side=vI.y;
    ${before}
    for(int coat=0;coat<2*uOnce;coat++){
      if(coat==1&&vB.z<.004)break;
      bool own=coat==0;
      float part=own?vI.x:0.,u=own?vI.z:vB.x,v=own?vI.w:vB.y,s=part<.5?u:(uBody.x-p.z)/uBody.y,f=v,
        under=own?step(uUnder,gl_FragCoord.y)*smoothstep(0.,.18,v):0.;
      ${coat}
      ${blend}
    }
    ${after}
  }`;

const STROKES = {
  // the height, and how large a pixel is, for the slopes
  relief: (snippet) =>
    twoCoats({
      before: 'float height=0.,n1=fb(vL*1.25+4.,5);',
      coat: `float h=0.;${snippet}`,
      blend: 'height=own?h:mix(height,h,vB.z);',
      after: 'gl_FragColor=vec4(height*16.,length(dFdx(vL))*256.,length(dFdy(vL))*256.,1.);',
    }),
  // the square root of the colour, and how rough it is
  colour: (snippet) =>
    twoCoats({
      before: 'vec4 paint=vec4(0.);float n1=fb(vL*1.25*12.6/uBody.z+4.,5),n2=fb(vL*4.3*12.6/uBody.z+11.,4);',
      coat: `vec3 c=vec3(.2);float rough=.40;${snippet}`,
      blend: 'vec4 coloured=vec4(clamp(c,0.,1.),clamp(rough,.2,.95));paint=own?coloured:mix(paint,coloured,vB.z);',
      after: 'gl_FragColor=vec4(sqrt(paint.rgb),paint.a);',
    }),
};

// building one takes a good moment, so every species keeps its two for the whole game
const brushes = new Map();
/** @param {Stroke} stroke */
export function brushOf(species, stroke) {
  const key = `${species} ${stroke}`;
  if (!brushes.has(key)) brushes.set(key, createBrush(BODIES[species].skin, stroke));
  return brushes.get(key);
}

/**
 * @param {import('./kit.js').Skin} skin
 * @param {Stroke} stroke
 */
const createBrush = (skin, stroke) =>
  createMaterial({
    paint: true,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    uniforms: {
      uSeed: { value: v3() },
      uVar: { value: new THREE.Vector4() },
      uBody: { value: new THREE.Vector4() },
      uGills: { value: new THREE.Vector4() },
      uEyeAt: { value: v3() },
      uEyeSize: { value: 1 },
      uHole: { value: v3() },
      uUnder: { value: 0 },
      uInverse: { value: 1 },
      uRim: { value: new THREE.Vector2() },
      uLips: { value: new THREE.Vector2() },
    },
    vs: VERTEX,
    fs: KIT + (skin.share ?? '') + STROKES[stroke](skin[stroke]),
  });

/** for bodies without them these lie where no skin is */
const NOWHERE = { hole: [0, 99, 0], gills: { from: 9, to: 10, count: 1 }, lips: [-9, -9] };
/**
 * What the snippets have to know about a body, in units of its drawing
 * @param {import('../anatomy/drawing.js').Drawing} form
 */
function factsOf(form) {
  if ('disc' in form) return { ...NOWHERE, eyeAt: form.eye.at };
  const { eye, gills = NOWHERE.gills, holes, nose, tube } = form;
  return {
    eyeAt: eye.at ?? createSkin(form)(eye.s, eye.f),
    hole: holes ? [holes.x, nose - tube * holes.s, holes.count] : NOWHERE.hole,
    gills,
    lips: LIPS,
  };
}

/**
 * A brush, dipped into the numbers of one animal
 * @param {string} species
 * @param {Stroke} stroke
 * @param {{ shape: Shape, seed: number, young: number, height: number }} animal  young: 1 for a newborn .. 0 for a grown one.
 *   height: that of the picture, in pixels
 */
export function dip(species, stroke, { shape, seed, young, height }) {
  const brush = brushOf(species, stroke);
  const { uniforms: u } = brush;
  const { form, scale } = shape;
  const { eyeAt, hole, gills, lips } = factsOf(form);
  const random = createRandom(seed * 7919 + 13);
  u.uSeed.value.set(seed % 251, (seed * 7) % 241, (seed * 13) % 239);
  u.uVar.value.set(random(), random(), random(), random());
  u.uBody.value.set(form.nose, form.tube, form.length, young);
  u.uGills.value.set(gills.from, gills.to, gills.count, 0);
  u.uEyeAt.value.fromArray(eyeAt);
  u.uEyeSize.value = form.eye.size;
  u.uHole.value.fromArray(hole);
  u.uUnder.value = height * UNDERSIDES;
  u.uInverse.value = 1 / scale;
  u.uRim.value.set(1 / height, 2 / height); // two pixels
  u.uLips.value.fromArray(lips);
  return brush;
}
