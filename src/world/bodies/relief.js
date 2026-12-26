// The painted ground of a world: height, slopes and a mask in a coarse cube map, and in a sharp one while you are near.
import * as THREE from 'three';
import { abs, hypot, lerp, max, min, sign, smoothstep } from '../../core/math.js';
import { nextPicture, prepareCube, startCube } from '../../render/bake.js';
import { noiseAt } from '../../render/noise.js';
import { byTier } from '../../render/stage.js';
import { createCloseUp, readHeights, readMask } from './heights.js';

const SHARPEN_WITHIN = 7; // radii above the ground
const LET_GO = SHARPEN_WITHIN * 1.35; // a little farther out, so that nobody at the border has it painted again and again
const FADE = 0.8; // how much of the change from coarse to sharp happens in a second
const LOW = 0.2; // radii above the ground. Whoever is closer may touch it soon
/** Rocks on the floor of a sea, which the maps are too coarse for. tile: units after which they come again, high: units, deeper: share of the depth at most */
const ROCKS = { tile: 126, high: 8, deeper: 0.09 };

/**
 * Shader code that reads the cube maps: ground(p, gap) all four channels, high(red) the height, lifted(red) how far the ground stands out, solid(red) the same,
 * but where there is a sea it is the floor of the sea. While the eye is in there, ground() knows the rocks on that floor as well
 */
export const RELIEF = `
uniform samplerCube uBase,uSharp;uniform float uSharpen,uLift,uDeep;uniform vec2 uSizes,uRocks;
vec4 painted(vec3 p,float gap){
  vec2 lod=max(vec2(0.),log2(gap*uSizes/1.5708));
  if(uSharpen>.999)return textureLod(uSharp,p,lod.y);
  vec4 a=textureLod(uBase,p,lod.x);
  return uSharpen>.001?mix(a,textureLod(uSharp,p,lod.y),uSharpen):a;
}
// How high the rocks stand on the floor of a sea, in shares of the radius, and the sand between them. Where the corners of the mesh are too far apart for them
// there are none
float rocks(vec3 p,float gap){
  vec3 q=p*uRocks.x;
  float a=VOL(q).r,much=smoothstep(.42,.60,VOL(q*.19+.3).r),rock=smoothstep(.55,.67,a+.10*much);
  return uRocks.y*(1.-smoothstep(.02,.10,gap*uRocks.x))*(rock*(.30+.70*much)*(.25+1.2*VOL(q*2.3+.4).g)+(a-.5)*.40);
}
vec4 ground(vec3 p,float gap){
  vec4 g=painted(p,gap);
  if(uUnder<.5||uDeep<=0.)return g;
#ifdef SHELL
  g.r+=rocks(p,gap)/(.56*uDeep);
#else
  if(g.r<.5){
    g.r+=(g.g-.5)/255.; // what the first channel is too coarse for, see paintCode() in surfaces.js
    float deep=pow(max(1.-g.r*2.,0.),1.25);
    g.r=.5-.5*pow(max(deep-rocks(p,gap)/uDeep*smoothstep(.02,.20,deep),1e-4),.8);
  }
#endif
  return g;
}
// unpacks the height, see HIGH() in surfaces.js
float high(float red){red=red*2.-1.;return red*abs(red);}
// how far the ground stands out. Low hills are lifted more than their share, so that you see them when you swim low
float lifted(float red){
  red=red*2.-1.;
#ifdef SEA
  red=max(red,0.);
#endif
  return sign(red)*pow(abs(red)+1e-6,1.25)*uLift;
}
float solid(float red){
#ifdef SHELL
  return uDeep*(.28*(red*2.-1.)-.72);
#else
  return uDeep>0.&&red<.5?-pow(1.-red*2.,1.25)*uDeep:lifted(red);
#endif
}`;

// a ground without hills, until the real one is painted
const smooth = new THREE.CubeTexture(new Array(6).fill(new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1, THREE.RGBAFormat)));
smooth.needsUpdate = true;

/** the points whose heights give a slope stand a little more than a pixel apart */
const slopeStep = (size) => max(0.0011, (1.5708 / size) * 1.15);

/** The same as rocks() above, for places close to the eye. p: the way from the middle of the world, however long. x, y: the uniform uRocks */
function rocksAt({ x: px, y: py, z: pz }, { x: tiles, y: high }) {
  const k = tiles / hypot(px, py, pz);
  const noise = (scale, off, channel) => noiseAt(px * k * scale + off, py * k * scale + off, pz * k * scale + off, channel);
  const a = noise(1, 0, 0);
  const much = smoothstep(0.42, 0.6, noise(0.19, 0.3, 0));
  const rock = smoothstep(0.55, 0.67, a + 0.1 * much);
  return high * (rock * (0.3 + 0.7 * much) * (0.25 + 1.2 * noise(2.3, 0.4, 1)) + (a - 0.5) * 0.4);
}

/**
 * code: the shader that paints the ground, see paintCode() in surfaces.js. ingredients: its uniforms. radius: in units. lift: how high the peaks are, as a
 * share of it. deep: how deep its sea is, shell: whether that lies under ice. photographs: those of a real planet, see photographs.js, or null
 */
export function createRelief(code, { ingredients, radius, lift, deep = 0, shell = false, photographs }) {
  const coarseSize = byTier(256, 256, 512);
  const sharpSize = byTier(768, 1024, 2048);
  const tiles = byTier(6, 8, 8); // along one edge of a side. The sharp map is painted tile by tile while you swim
  const tilesPerFrame = byTier(1, 2, 3);
  const step = { value: 1 };
  const brushes = { ...ingredients, uStep: step };
  const uniforms = {
    ...brushes,
    uBase: { value: smooth },
    uSharp: { value: smooth },
    uSharpen: { value: 0 }, // 0 coarse, 1 sharp
    uSizes: { value: new THREE.Vector2(coarseSize, sharpSize) },
    uLift: { value: lift },
    uDeep: { value: deep },
    uRocks: { value: new THREE.Vector2(radius / ROCKS.tile, min(ROCKS.high / radius, deep * ROCKS.deeper)) },
  };
  const isFine = deep > 0 && !shell; // the depth of an open sea is painted in two channels
  let coarse = null;
  let sharp = null;
  let heightAt = null;
  let closeUp = null; // the heights of the sharp map around the eye
  let mask = null; // read once, for whoever asks first
  let gone = false;

  /** one side with every picture. All six of them take the graphics card as long as up to eight pictures */
  async function paint() {
    await prepareCube(code);
    if (gone) return;
    step.value = slopeStep(coarseSize);
    const job = startCube(coarseSize, code, { uniforms: brushes });
    while (!job.step()) {
      await nextPicture();
      if (gone) return job.dispose();
    }
    coarse = job;
    uniforms.uBase.value = uniforms.uSharp.value = coarse.texture;
    if (lift > 0) heightAt = await readHeights(coarse.target, coarseSize, isFine);
  }
  /** faces: only some sides of the cube */
  const startSharp = (faces) => startCube(sharpSize, code, { uniforms: brushes, tiles, faces });
  function paintSharp(count) {
    if (!sharp || sharp.done) return;
    step.value = slopeStep(sharpSize);
    if (sharp.step(count)) uniforms.uSharp.value = sharp.texture;
  }
  function dropSharp() {
    uniforms.uSharpen.value = 0;
    uniforms.uSharp.value = coarse.texture;
    sharp?.dispose();
    sharp = closeUp = null;
    photographs?.shrink();
  }
  /** how far the ground stands out as a share of the radius, from a height as it was painted. The same as lifted() above */
  function liftedTo(red) {
    const y = red * 2 - 1;
    return sign(y) * abs(y) ** 1.25 * lift;
  }
  /** the same as solid() of ground() above. d: the direction */
  function solidTo(red, d) {
    const y = red * 2 - 1;
    if (shell) return deep * (0.28 * y - 0.72) + rocksAt(d, uniforms.uRocks.value);
    if (!deep || y >= 0) return liftedTo(red);
    const down = abs(y) ** 1.25;
    return -deep * max(down - (rocksAt(d, uniforms.uRocks.value) / deep) * smoothstep(0.02, 0.2, down), 0);
  }
  /** a height as it was painted, just as it is drawn, but only around the eye. Farther away it is that of the coarse map */
  function exactly(d) {
    const { value: sharpness } = uniforms.uSharpen;
    const close = sharpness > 0 && closeUp ? closeUp.at(d) : null;
    if (close === null) return heightAt(d);
    return sharpness < 1 ? lerp(heightAt(d), close, sharpness) : close;
  }

  return {
    uniforms,
    /** the ground as it looks from afar. Resolves when it is there and nobody can swim through its mountains any more */
    paint,
    /** how far the ground stands out in direction d, as a share of the radius. A little wider beside steep walls, for whoever asks for one place only */
    at: (d) => (heightAt ? liftedTo(heightAt(d)) : 0),
    /** the same just as it is drawn, but only around the eye. Farther away it is at() */
    exactAt: (d) => (heightAt ? liftedTo(exactly(d)) : 0),
    /** both once more for the solid ground: below a sea it is the floor of the sea, so it is less than 0 */
    floorAt: (d) => (heightAt ? solidTo(heightAt(d), d) : 0),
    exactFloorAt: (d) => (heightAt ? solidTo(exactly(d), d) : 0),
    /** whether paint() is through */
    isReady: () => !!coarse && (!lift || !!heightAt),
    /** see heights.js. Only once it is ready */
    readMask: () => (mask ??= readMask(coarse.target, coarseSize)),
    /** altitude: radii above the ground. allowed: this world may have a sharp surface */
    stream(altitude, allowed) {
      const wanted = allowed && !!coarse && altitude < SHARPEN_WITHIN;
      if (wanted && !sharp) {
        if (photographs && !photographs.large) photographs.enlarge();
        else sharp = startSharp();
      }
      if (wanted || altitude <= LET_GO) return;
      if (sharp) dropSharp();
      else photographs?.shrink(); // they came when it was too late for a sharp surface
    },
    /** distance: radii from the middle to the eye. toEye: its direction, in the space of the world */
    update(dt, distance, toEye) {
      // from afar the mountains are drawn lower, so that a planet looks large and round and not like a potato
      uniforms.uLift.value = lift * lerp(1, 0.4, smoothstep(0.5, 2.6, distance - 1));
      paintSharp(tilesPerFrame);
      if (!sharp?.done) return;
      uniforms.uSharpen.value = min(1, uniforms.uSharpen.value + dt * FADE);
      if (!lift || distance > 1 + lift + LOW) return;
      closeUp ??= createCloseUp(sharp.target, sharpSize, isFine);
      closeUp.fetchAround(toEye);
    },
    /** paints everything at once, for tests and pictures. faces: only some sides of the cube */
    async finish(faces) {
      if (!coarse) await paint();
      await photographs?.enlarge();
      sharp ??= startSharp(faces);
      paintSharp(Infinity);
      uniforms.uSharpen.value = 1;
    },
    dispose() {
      gone = true;
      if (coarse) dropSharp();
      coarse?.dispose();
    },
  };
}
