// Helpers for the small scenes in lab/: a camera, a plain picture without gas and bloom, and saving shots.
import * as THREE from 'three';
import '../src/render/noise.js';
import { camera, canvas, renderer, scene, shared } from '../src/render/stage.js';
import { drawPass, FLAT } from '../src/render/bake.js';
import { createBody, fetchLooks, prepareWeather } from '../src/world/bodies.js';
import { createMarks } from '../src/world/bodies/marks.js';
import { createWaves } from '../src/world/bodies/waves.js';

export const options = window.labOptions ?? {};
const W = innerWidth;
const H = innerHeight;
renderer.setSize(W, H, false);
camera.aspect = W / H;
const picture = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const tone = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: picture.texture } },
  vertexShader: FLAT,
  fragmentShader:
    'varying vec2 vU;uniform sampler2D uTex;void main(){vec3 c=texture2D(uTex,vU).rgb*1.06;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}',
  depthTest: false,
});
export function draw() {
  renderer.setRenderTarget(picture);
  renderer.clear();
  renderer.render(scene, camera);
  drawPass(tone, null);
}
/** puts the camera at `from`, looking at `at` */
export function look(from, at, fov = 45, up = [0, 1, 0]) {
  camera.position.set(...from);
  camera.up.set(...up);
  camera.lookAt(...at);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
export async function snap(name) {
  draw();
  await window.saveShot(name, canvas.toDataURL('image/jpeg', 0.92));
}
/** what a ground shows of those who swim over it, one set for all worlds of a scene */
export const marks = createMarks();
export const waves = createWaves();
/** one world with its ground painted, as the game builds them. spec: one of data/voyages.js */
export async function buildBody(spec, options) {
  await prepareWeather();
  const body = createBody(await fetchLooks(spec), { marks, waves, ...options });
  await body.paint();
  return body;
}
export const done = () => window.labDone();
export { camera, canvas, renderer, scene, shared, THREE };
