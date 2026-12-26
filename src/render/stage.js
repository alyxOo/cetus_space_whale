// The renderer, the scene, the camera, and the values that every shader shares.
import { ColorManagement, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { time } from '../core/clock.js';
import { fitTo, graphicsNow } from './graphics.js';

ColorManagement.enabled = false; // all shaders here work in linear light and convert at the very end themselves

export const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('view'));
export const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.autoClear = false;

export const scene = new Scene();
export const camera = new PerspectiveCamera(60, 1, 1, 5000000);

const phone = matchMedia('(pointer:coarse)').matches;
const memory = navigator.deviceMemory ?? 8;
const chip = (() => {
  const gl = renderer.getContext();
  const name = String(gl.getParameter(gl.RENDERER));
  if (name !== 'WebKit WebGL') return name; // Firefox says it at once, and does not like the question that Chrome and Safari need
  const names = gl.getExtension('WEBGL_debug_renderer_info');
  return names ? String(gl.getParameter(names.UNMASKED_RENDERER_WEBGL)) : name;
})();
// graphics that share the memory and the heat of the processor. Those of AMD are called "Radeon Graphics", "Radeon Vega 8 Graphics" or "Radeon 780M". Firefox
// says "Radeon HD 3200 Graphics, or similar" for the first of these
const shared3d =
  /intel|iris|uhd|hd graphics|mali|adreno|powervr|llvmpipe|swiftshader|software|basic render|radeon(\(tm\))? ((hd |(rx )?vega )?(\d+m? )?graphics|\d{3}m)/i.test(
    chip,
  );
/** what the machine can probably take */
const power = phone || memory < 4 ? 'low' : !shared3d && memory >= 8 && (navigator.hardwareConcurrency ?? 4) >= 8 ? 'high' : 'mid';
fitTo(power);
export const device = {
  phone,
  chip,
  tier: graphicsNow().detail, // how fine things are built: low, mid or high. The player may change it, see takeDetail() in quality.js
  anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
};
/** Modules pick the sizes of their pictures and their counts with this, at the moment when they build something and never while they are loaded */
export const byTier = (low, mid, high) => ({ low, mid, high })[device.tier];

/** uniforms that every material gets. See render/glsl.js for what they mean */
export const shared = {
  uT: time, // game time in seconds
  uSunP: { value: new Vector3(-100000, 40000, -60000) }, // where the sun is
  uSunlight: { value: new Vector3(3.4, 1.52, 1.58) }, // its light
  uLife: { value: 0 }, // 0..1, how much of the world is awake
  uBeat: { value: 0 }, // jumps to 1 on every kick drum
  uStill: { value: 0 }, // 1 if no bright light may flash, for those who have chosen calm motion
  uHaze: { value: 0.000003 }, // how fast far things sink into the sky
  uTint: { value: new Vector3(1, 1, 1) }, // colour of the empty sky, 1 1 1 is the outrun violet
  uBask: { value: new Vector3() }, // light that comes from all around, close to the great sun and inside it
  uVol: { value: null }, // the block of tileable noise
  uSky: { value: null }, // the painted sky, a cube map holding the square root of the colour
  uOnce: { value: 1 }, // always 1, see PAINT in render/glsl.js
  uUnder: { value: 0 }, // 1 while the eye is below the surface of a sea
  uSize: { value: 1 }, // how large the animal is that you are, 1 is a humpback. What fades close to the eye does so at a distance that fits it
};
