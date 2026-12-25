// old and new gas pass, picture by picture in turns
import { camera, done, options, renderer, shared, THREE } from './kit.js';
import { drawPass } from '../src/render/bake.js';
import { setLight } from '../src/world/sun.js';
import { gasUniforms, showClouds } from '../src/render/gas.js';
import { pictureMaterials } from '../src/render/post.js';
import { plumeUniforms } from '../src/render/plumes.js';
import { SEA } from '../src/render/water.js';
import { VOYAGES } from '../src/data/voyages.js';
import { linear, v3 } from '../src/core/math.js';
import { KINDS } from './try-kinds.js';
import { numbersOf } from './try-numbers.js';
import old from '/tmp/neb/x/old-pass.json';
const voyage = VOYAGES.cetus;
setLight({ position: voyage.sun.position, light: voyage.sun.light, tint: v3(1, 1, 1), haze: voyage.sky.haze });
const [w, h] = [+(options.w ?? 640), +(options.h ?? 360)];
const steps = +(options.steps ?? 20);
const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
const far = new THREE.DataTexture(new Float32Array([0, 0, 0, 500]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
far.needsUpdate = true;
const N = 8;
const vecs = () => ({ value: Array.from({ length: N }, () => v3()) });
const fresh = pictureMaterials[0];
const u = fresh.uniforms;
u.uMain.value = far;
u.uSteps.value = steps;
const before = new THREE.ShaderMaterial({
  vertexShader: old.vs,
  fragmentShader: old.fs,
  depthTest: false,
  depthWrite: false,
  blending: THREE.NoBlending,
  uniforms: {
    uMain: { value: far },
    uCam: u.uCam,
    uRt: u.uRt,
    uUp: u.uUp,
    uFw: u.uFw,
    uTan: u.uTan,
    uSteps: { value: steps },
    uN: { value: Array.from({ length: N }, () => new THREE.Vector4()) },
    uNs: vecs(),
    uNa: vecs(),
    uNb: vecs(),
    uCount: { value: 1 },
    uKind: { value: new Array(N).fill(0) },
    uHole: { value: new THREE.Vector4() },
    uPlumeSteps: { value: 16 },
    ...plumeUniforms,
    ...shared,
    ...SEA,
  },
});
const gl = renderer.getContext();
const pixel = new Uint16Array(4);
const finish = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.HALF_FLOAT, pixel);
const R = 7500;
const position = v3(30000, 2000, -20000);
const time = (material) => {
  const t = performance.now();
  drawPass(material, target);
  finish();
  return performance.now() - t;
};
const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const rounds = +(options.rounds ?? 9);
const away = v3()
  .subVectors(position, voyage.sun.position)
  .setY(0)
  .normalize()
  .applyAxisAngle(v3(0, 1, 0), 0.6);
for (const [name, dist] of [
  ['far', 4],
  ['close', 1.25],
  ['inside', 0.35],
]) {
  camera.position.copy(position).addScaledVector(away, R * dist);
  camera.lookAt(position);
  camera.fov = 56;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const e = camera.matrixWorld.elements,
    p = camera.projectionMatrix.elements;
  u.uCam.value.copy(camera.position);
  u.uRt.value.set(e[0], e[1], e[2]);
  u.uUp.value.set(e[4], e[5], e[6]);
  u.uFw.value.set(-e[8], -e[9], -e[10]);
  u.uTan.value.set(1 / p[0], 1 / p[5]);
  before.uniforms.uN.value[0].set(position.x, position.y, position.z, R);
  before.uniforms.uNs.value[0].set(1, 1, 1);
  before.uniforms.uNa.value[0].copy(linear('#ff8a5a'));
  before.uniforms.uNb.value[0].copy(linear('#4a1470'));
  const rows = [];
  for (const kind of Object.keys(KINDS)) {
    showClouds([{ position, radius: R, stretch: v3(1, 1, 1), numbers: numbersOf(KINDS[kind]) }], camera.position);
    time(before);
    time(fresh);
    const all = { full: [], shell: [], fresh: [] };
    for (let i = 0; i < rounds; i++) {
      before.uniforms.uKind.value[0] = 0;
      all.full.push(time(before));
      all.fresh.push(time(fresh));
      before.uniforms.uKind.value[0] = 1;
      all.shell.push(time(before));
      all.fresh.push(time(fresh));
    }
    rows.push(`${kind} ${middle(all.fresh).toFixed(1)} (old full ${middle(all.full).toFixed(1)}, shell ${middle(all.shell).toFixed(1)})`);
  }
  console.log(name, rows.join(' | '));
}
void gasUniforms;
done();
