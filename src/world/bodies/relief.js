// The painted ground of a world: height, slopes and a mask in a coarse cube map, and in a sharp one while you are near.
import * as THREE from 'three';
import { abs, lerp, max, min, sign, smoothstep } from '../../core/math.js';
import { paintCube, prepareCube, startCube } from '../../render/bake.js';
import { byTier } from '../../render/stage.js';
import { createCloseUp, readHeights } from './heights.js';

const SHARPEN_WITHIN = 7; // radii above the ground
const LET_GO = SHARPEN_WITHIN * 1.35; // a little farther out, so that nobody at the border has it painted again and again
const FADE = 0.8; // how much of the change from coarse to sharp happens in a second
const LOW = 0.2; // radii above the ground. Whoever is closer may touch it soon

/** Shader code that reads the cube maps: ground(p, gap) all four channels, high(red) the height, lifted(red) how far the ground stands out */
export const RELIEF = `
uniform samplerCube uBase,uSharp;uniform float uSharpen,uLift;uniform vec2 uSizes;
vec4 ground(vec3 p,float gap){
  vec2 lod=max(vec2(0.),log2(gap*uSizes/1.5708));
  if(uSharpen>.999)return textureLod(uSharp,p,lod.y);
  vec4 a=textureLod(uBase,p,lod.x);
  return uSharpen>.001?mix(a,textureLod(uSharp,p,lod.y),uSharpen):a;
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
}`;

// a ground without hills, until the real one is painted
const smooth = new THREE.CubeTexture(new Array(6).fill(new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1, THREE.RGBAFormat)));
smooth.needsUpdate = true;

/** the points whose heights give a slope stand a little more than a pixel apart */
const slopeStep = (size) => max(0.0011, (1.5708 / size) * 1.15);

/**
 * code: the shader that paints the ground, see paintCode() in surfaces.js. ingredients: its uniforms. lift: how high the peaks are, as a share of the radius.
 * photographs: those of a real planet, see photographs.js, or null
 */
export function createRelief(code, { ingredients, lift, photographs }) {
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
  };
  let coarse = null;
  let sharp = null;
  let heightAt = null;
  let closeUp = null; // the heights of the sharp map around the eye
  let gone = false;

  async function paint() {
    await prepareCube(code);
    if (gone) return;
    step.value = slopeStep(coarseSize);
    coarse = paintCube(coarseSize, code, { uniforms: brushes });
    uniforms.uBase.value = uniforms.uSharp.value = coarse.texture;
    if (lift > 0) heightAt = await readHeights(coarse.target, coarseSize);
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

  return {
    uniforms,
    /** the ground as it looks from afar. Resolves when it is there and nobody can swim through its mountains any more */
    paint,
    /** how far the ground stands out in direction d, as a share of the radius. A little wider beside steep walls, for whoever asks for one place only */
    at: (d) => (heightAt ? liftedTo(heightAt(d)) : 0),
    /** the same just as it is drawn, but only around the eye. Farther away it is at() */
    exactAt(d) {
      if (!heightAt) return 0;
      const { value: sharpness } = uniforms.uSharpen;
      const close = sharpness > 0 && closeUp ? closeUp.at(d) : null;
      if (close === null) return liftedTo(heightAt(d));
      return liftedTo(sharpness < 1 ? lerp(heightAt(d), close, sharpness) : close);
    },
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
      closeUp ??= createCloseUp(sharp.target, sharpSize);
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
