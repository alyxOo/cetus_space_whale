// Shows one landmark from several sides. usage: node test/lab.mjs lab/phenomena.js 640 360 kind=galaxy
import { camera, done, options, scene, shared, snap, THREE } from './kit.js';
import { add, createMaterial } from '../src/render/material.js';
import { paintCube } from '../src/render/bake.js';
import { random } from '../src/core/random.js';
import { v3 } from '../src/core/math.js';
import * as kinds from '../src/world/phenomena/index.js';

shared.uSky.value = paintCube(
  256,
  'vec4 paint(vec3 d){float n=.5+.6*fb(d*2.+3.,6);vec3 c=mix(vec3(.02,.012,.12),vec3(.42,.03,.2),smoothstep(.3,.8,n))*smoothstep(.45,.9,n)*.8;return vec4(sqrt(c),1.);}',
  { uniforms: { uSeed: { value: v3() } } },
).texture;
add(
  new THREE.Mesh(
    new THREE.SphereGeometry(100, 32, 24),
    createMaterial({
      side: THREE.BackSide,
      depthTest: false,
      depthWrite: false,
      vs: 'varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww;}',
      fs: 'varying vec3 vD;uniform samplerCube uSky;void main(){vec3 d=normalize(vD),t=textureCube(uSky,d).rgb;vec3 g=d*140.,i=floor(g),f=g-i-.5;gl_FragColor=vec4(glow(d,normalize(uSunP-cameraPosition))+t*t+step(.995,h21(i.xy+i.z*17.31))*exp(-dot(f,f)*50.),60.);}',
    }),
  ),
  -100,
);
const position = v3(-24939, -9500, -8483);
const kind = options.kind ?? 'galaxy';
const thing = kinds[kind](
  { position, exit: position.clone().add(v3(0, 9000, 0)), seed: 5, ...JSON.parse(options.entry ?? '{}') },
  { random, world: null },
);
const views = (options.at ?? '9000,4200,5200;3000,900,1200;900,260,300').split(';').map((s) => s.split(',').map(Number));
const wait = +(options.t ?? 7);
for (let t = 0; t < wait; t += 1 / 20) {
  shared.uT.value += 1 / 20;
  camera.position.copy(position).add(v3(...views[0]));
  if (t < wait - 1) continue;
  thing.update(1 / 20, camera.position, { position: camera.position, forward: v3(0, 0, 1) });
}
const centre = thing.position ?? position;
for (const [n, [x, y, z, fov = 55, tx = 0, ty = 0, tz = 0]] of views.entries()) {
  camera.position.copy(centre).add(v3(x, y, z));
  camera.lookAt(centre.clone().add(v3(tx, ty, tz)));
  camera.fov = fov;
  camera.far = 400000;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  thing.update(1e-4, camera.position, { position: camera.position, forward: v3(0, 0, 1) });
  const began = performance.now();
  await snap(kind + '-' + n);
  console.log(kind, n, Math.round(performance.now() - began) + ' ms', scene.children.length);
}
done();
