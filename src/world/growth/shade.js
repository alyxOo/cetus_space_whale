// The shade that plants throw on the ground, and the pools of their own light: a small map of the land around the eye, seen from above, with two soft discs for
// each of them. The ground reads it, see bodies/shade.js, and so do the small plants under the trees.
import * as THREE from 'three';
import { max, v3 } from '../../core/math.js';
import { compile } from '../../render/bake.js';
import { createMaterial, instanced, quad } from '../../render/material.js';
import { renderer } from '../../render/stage.js';
import { cast } from '../bodies/shade.js';
import { CROPS, ROOTS } from './roots.js';
import { colourOf } from './tones.js';

const PIXELS = 256;
const WIDE = 190; // units from the middle of the map to its edge
const MOVES = 26; // units. When the eye is so much farther on, the map moves after it

const VERTEX = `${ROOTS}
attribute float aId;uniform float uR,uCastWide;uniform mat3 uCastAt;uniform vec3 uSunHere,uLights[${CROPS * 2}];uniform vec4 uThrows[${CROPS}];
varying vec2 vQ;varying vec4 vC;varying float vOwn;
void main(){
  float id=floor(aId*.5+.01),isShade=aId-id*2.;
  ivec2 at=plantAt(id);
  vec4 stand=texelFetch(uStand,at,0),a=texelFetch(uPlants,ivec2(at.x*2,at.y),0),
    b=texelFetch(uPlants,ivec2(at.x*2+1,at.y),0),song=texelFetch(uSong,at,0);
  int crop=int(b.z);float own=fract(b.z),size=a.w*stand.z/uR;
  vec4 throws=uThrows[crop]; // how wide its crown is, how high that hangs, how dark its shade is, how bright its light
  vec3 P=uCastAt*a.xyz,sun=uCastAt*uSunHere;vec2 q=position.xy,off=vec2(0.);float r=size*throws.x;
  if(isShade>.5){
    // the lower the sun, the longer the shade, and the farther away from the foot it lies
    float low=1./max(sun.z,.24);vec2 way=normalize(sun.xy+1e-5);
    off=-sun.xy*low*size*throws.y;
    q=way*dot(q,way)*min(low,2.6)+(q-way*dot(q,way));
    vC=vec4(0.,0.,0.,throws.z*stand.w*smoothstep(.02,.2,sun.z));
  }else{
    float night=1.-smoothstep(-.12,.16,sun.z),t=max(song.y-.12,0.),
      flash=(song.x*(smoothstep(-.1,.08,song.y-.05)*exp(-t*2.4)*1.4+smoothstep(.05,.4,song.y)*exp(-t*.6)*.5)
        +song.z*.4);
    r*=1.35;vC=vec4(uLights[crop*2+(own>.68?1:0)]*throws.w*(night*.22+flash*(.5+1.7*night))*song.w,.30*throws.z);
  }
  vQ=position.xy;vOwn=own*31.;
  gl_Position=stand.z<.01||P.z<.5?vec4(2.,2.,2.,1.):vec4((P.xy+off+q*r)/uCastWide,0.,1.);
}`;
const FRAGMENT = `
varying vec2 vQ;varying vec4 vC;varying float vOwn;
void main(){
  float r=dot(vQ,vQ);if(r>1.)discard;
  // light falls through the gaps between the leaves
  float gaps=smoothstep(.30,.62,VOL(vec3(vQ*.42+vOwn,vOwn*.37)).g+(1.-r)*.16);
  gl_FragColor=vec4(vC.rgb*(1.-r)*(1.-r),vC.a*smoothstep(1.,.55,r)*mix(1.,gaps,step(.001,vC.a)*step(vC.r+vC.g+vC.b,1e-5)));
}`;

/**
 * beds: see beds.js. most: how many plants there can be. roots: see roots.js
 * @param {{ beds: import('./beds.js').Beds, most: number, roots: import('./roots.js').Roots }} around
 */
export function createShade({ beds, most, roots }) {
  const target = new THREE.WebGLRenderTarget(PIXELS, PIXELS, { type: THREE.HalfFloatType, depthBuffer: false });
  const geometry = quad();
  const ids = instanced(most, 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aId', ids);
  geometry.instanceCount = 0;
  const uniforms = {
    ...roots.uniforms,
    ...cast,
    uR: { value: 1 },
    uLights: { value: Array.from({ length: CROPS * 2 }, () => v3()) },
    uThrows: { value: Array.from({ length: CROPS }, () => new THREE.Vector4()) },
  };
  // light adds up, and everything takes its share of the sun that is left
  const material = createMaterial({
    uniforms,
    vs: VERTEX,
    fs: FRAGMENT,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const stage = new THREE.Scene();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  stage.add(mesh);
  const lens = new THREE.Camera();
  const middle = v3(); // the direction over which the map lies, in the space of the world
  const side = v3();
  const over = v3();
  const eye = v3();
  let throwing = []; // which crops do so

  function moveTo(direction) {
    middle.copy(direction);
    side.set(-middle.z, 0, middle.x);
    if (side.lengthSq() < 0.01) side.set(0, middle.z, -middle.y);
    side.normalize();
    over.crossVectors(middle, side);
    cast.uCastAt.value.set(side.x, side.y, side.z, over.x, over.y, over.z, middle.x, middle.y, middle.z);
  }

  return {
    ready: compile(stage),
    /**
     * Another world, or none
     * @param {import('../bodies/record.js').Body | null} body
     * @param {import('./grounds.js').Crop[]} crops
     */
    settle(body, crops) {
      cast.uCastWide.value = 0;
      cast.uCast.value = null;
      throwing = crops.map(({ kind }) => kind.throws);
      if (!body || !throwing.some(Boolean)) return;
      uniforms.uR.value = body.radius;
      cast.uCastWide.value = WIDE / body.radius;
      cast.uCast.value = target.texture;
      const { value: ink } = body.uniforms.uInk;
      crops.forEach(({ kind: { throws }, tones }, i) => {
        if (throws) uniforms.uThrows.value[i].set(throws.wide, throws.high, throws.dark, throws.bright);
        for (const k of [0, 1]) uniforms.uLights.value[i * 2 + k].copy(colourOf(tones[3 + k], ink));
      });
      moveTo(eye.set(0, 0, 1));
    },
    /**
     * Once in every frame, when the roots are there. here: the eye, seen from the middle of the world. hidden: by crop, whether the surface of a sea lies between
     * the eye and them
     */
    draw(here, hidden) {
      if (!cast.uCast.value) return;
      const { value: wide } = cast.uCastWide;
      eye.copy(here).normalize();
      if (eye.distanceTo(middle) * uniforms.uR.value > MOVES) moveTo(eye);
      let count = 0;
      for (const { first, count: planted, crop, at } of beds.list) {
        const throws = throwing[crop];
        if (!throws || hidden[crop] || max(Math.abs(at.dot(side)), Math.abs(at.dot(over))) > wide * 1.2 || at.dot(middle) < 0) continue;
        for (let id = first; id < first + planted && count < most - 1; id++) {
          ids.array[count++] = id * 2;
          ids.array[count++] = id * 2 + 1;
        }
      }
      geometry.instanceCount = count;
      ids.clearUpdateRanges();
      ids.addUpdateRange(0, count);
      ids.needsUpdate = true;
      renderer.setRenderTarget(target);
      renderer.clear(); // no light, and all of the sun
      if (count) renderer.render(stage, lens);
    },
    dispose() {
      cast.uCastWide.value = 0;
      cast.uCast.value = null;
      target.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
