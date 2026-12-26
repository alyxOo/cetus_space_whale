// Paints a sample of every planet and every skin and saves the raw numbers, to see that a change of the noise keeps the pictures as they were:
//   node test/lab.mjs lab/paint-check.js 64 64 as=before      then change something      node test/lab.mjs lab/paint-check.js 64 64 as=after
//   node test/compare.mjs shots/paint-before.bin shots/paint-after.bin
import { done, options, renderer, THREE } from './kit.js';
import { drawPass, FLAT, startCube } from '../src/render/bake.js';
import { createAnimal } from '../src/life/animal.js';
import { SPECIES } from '../src/data/species.js';
import { paintCode, SURFACES } from '../src/world/surfaces.js';

const SIZE = 96;
const names = [];
const parts = [];
for (const id of Object.keys(SURFACES)) {
  const uniforms = {
    uSeed: { value: new THREE.Vector3(17, 5, 11) },
    uStep: { value: 0.006 },
    uMix: { value: new THREE.Vector4(...SURFACES[id].mix) },
    uEye: { value: new THREE.Vector3(1, 0, 0) },
    ...(SURFACES[id].map
      ? {
          uMap: { value: null },
          uExtra: { value: null },
          uBlank: { value: new THREE.Vector3(9, 9, 9) },
          uPhoto: { value: new THREE.Vector2(1.5, 1.1) },
          uPeak: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) },
          uRise: { value: new Array(16).fill(0) },
        }
      : {}),
  };
  const job = startCube(SIZE, paintCode(id), { uniforms, faces: [0, 4] });
  job.step(Infinity);
  for (const face of [0, 4]) {
    const pixels = new Uint8Array(SIZE * SIZE * 4);
    renderer.readRenderTargetPixels(job.target, 0, 0, SIZE, SIZE, pixels, face);
    names.push(`${id} ${face}`);
    parts.push(pixels);
  }
}
const copy = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: null } },
  vertexShader: FLAT,
  fragmentShader: 'varying vec2 vU;uniform sampler2D uTex;void main(){gl_FragColor=textureLod(uTex,vU,0.);}',
  blending: THREE.NoBlending,
  depthTest: false,
});
for (const species of Object.keys(SPECIES))
  for (const age of ['adult', 'calf']) {
    const animal = createAnimal(species, { seed: 7, detail: 'low', age, skin: 256 });
    for (const slot of ['uPaint', 'uSlopes']) {
      const texture = animal.uniforms[slot].value;
      const { width, height } = texture.image;
      const target = new THREE.WebGLRenderTarget(width, height);
      copy.uniforms.uTex.value = texture;
      drawPass(copy, target);
      const pixels = new Uint8Array(width * height * 4);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
      names.push(`${species} ${age} ${slot}`);
      parts.push(pixels);
      target.dispose();
    }
  }
const list = names.map((name, i) => [name, parts[i].length]);
const head = new TextEncoder().encode(JSON.stringify(list) + '\n');
const all = new Uint8Array(head.length + parts.reduce((n, p) => n + p.length, 0));
all.set(head);
parts.reduce((at, p) => (all.set(p, at), at + p.length), head.length);
let text = '';
for (let i = 0; i < all.length; i += 32768) text += String.fromCharCode(...all.subarray(i, i + 32768));
await window.saveFile(`paint-${options.as ?? 'now'}.bin`, btoa(text));
console.log(`${names.length} samples`);
done();
