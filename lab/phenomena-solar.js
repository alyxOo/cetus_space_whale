// The solar wind from above, the edge of the bubble from inside, the belt and Io's ring with a stand-in planet.
import { camera, done, scene, shared, snap, THREE } from './kit.js';
import { add, createMaterial } from '../src/render/material.js';
import { createPhenomena } from '../src/world/phenomena.js';
import { v3 } from '../src/core/math.js';
import { paintCube } from '../src/render/bake.js';

shared.uSky.value = paintCube(64, 'vec4 paint(vec3 d){return vec4(.08,.05,.2,1.);}', { uniforms: { uSeed: { value: v3() } } }).texture;
shared.uSunP.value.set(0, 0, 0);
const body = (id, radius, x, y, z) => ({ id, radius, position: v3(x, y, z), wake: 1 });
const bodies = [
  body('mars', 900, -24000, 0, 24000),
  body('jupiter', 2600, 30000, 0, -30800),
  body('io', 300, 35200, 400, -30800),
  body('earth', 1200, 0, 0, 27000),
  body('saturn', 2400, 0, 0, -52000),
];
for (const b of [...bodies, body('sun', 5000, 0, 0, 0)]) {
  const mesh = add(
    new THREE.Mesh(
      new THREE.SphereGeometry(b.radius, 64, 40),
      createMaterial({
        vs: 'varying vec3 vW,vN;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fs: `varying vec3 vW,vN;void main(){vec3 L=normalize(uSunP-vW);SOLID(${b.id === 'sun' ? 'vec3(4.,1.8,.6)' : 'vec3(.16,.13,.14)*(uSunlight*max(dot(normalize(vN),L),0.)+.02)'});}`,
      }),
    ),
  );
  mesh.position.copy(b.position);
}
const phenomena = createPhenomena({ id: 'solar', seed: 1 }, { bodies, sun: { position: v3(), radius: 5000 } });
const player = { position: v3(), forward: v3(0, 0, 1), voice: 1 };
const show = async (name, from, at, fov = 60) => {
  camera.position.set(...from);
  camera.lookAt(...at);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  player.position.copy(camera.position);
  for (let i = 0; i < 40; i++) {
    shared.uT.value += 0.05;
    phenomena.update(0.05, camera.position, player);
  }
  await snap(name);
};
await show('wind', [0, 60000, 42000], [0, 0, 0]);
await show('edge', [0, 9000, 53500], [6000, 14000, 60000]);
await show('torus', [36500, 2600, -22500], [30000, 0, -30800]);
await show('polar', [800, 2100, 28500], [0, 900, 27000]);
await show('hexagon', [900, 5200, -49500], [0, 2000, -52000], 50);
await show('belt', [-28500, 500, 33500], [-30500, 200, 30500]);
console.log(scene.children.length);
done();
