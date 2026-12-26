// What water and light do round an animal: the breath of four whales, ribbons, bubbles, a ring and sparks, and the waves of a song.
// options: speed (how fast you swim, in units a second)
import { done, look, options, shared, snap, THREE } from './kit.js';
import { createEffects } from '../src/world/effects.js';
import { v3, sin, cos } from '../src/core/math.js';
import { add, createMaterial } from '../src/render/material.js';

const effects = createEffects();
const base = v3(30000, 2000, -20000); // far from the origin, as in the game
const body = add(
  new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 24),
    createMaterial({
      vs: 'varying vec3 vW,vN;void main(){vN=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fs: 'varying vec3 vW,vN;void main(){vec3 L=normalize(uSunP-vW);SOLID(vec3(.03,.05,.09)*(uSunlight*max(dot(normalize(vN),L),0.)+ambient(normalize(vN),L)*3.));}',
    }),
  ),
);
body.scale.set(1.6, 1.5, 6);
body.position.copy(base);
const at = (x, y, z) => v3(x, y, z).add(base);
const animal = (species, depth) => ({
  species,
  depth,
  speed: 0,
  up: v3(0, 1, 0),
  forward: v3(0, 0, 1),
  right: v3(-1, 0, 0),
  blowholes: [at(0.2, 1.4, 3), at(-0.2, 1.4, 3)],
});
const run = (seconds, each) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    shared.uT.value += 1 / 60;
    each?.(t);
    effects.update(1 / 60, { velocity: v3(0, 0, options.speed ? +options.speed : 60) });
  }
};
const view = (x, y, z, fov = 50, tx = 0, ty = 1, tz = 0) =>
  look([base.x + x, base.y + y, base.z + z], [base.x + tx, base.y + ty, base.z + tz], fov);
view(-16, 5, 4, 55, 0, 4, 2);
for (const [species, depth] of [
  ['humpback', 1.6],
  ['bluewhale', 2],
  ['spermwhale', 1.6],
  ['orca', 1],
]) {
  effects.blow(animal(species, depth), 1);
  run(0.9);
  await snap('blow-' + species);
  run(5);
}
const trail = effects.trails(2);
trail.set(0, v3(1, 0.06, 0.3), 0.5);
trail.set(1, v3(0.05, 0.6, 1), 0.5);
const tips = [at(4, 0, 0), at(-4, 0, 0)];
tips.forEach((p, i) => trail.fill(i, p));
run(1.6, (t) => {
  tips.forEach((p, i) => p.copy(at((i ? -4 : 4) + sin(t * 4), cos(t * 5 + i), t * 16 - 12)));
  trail.step(1 / 60, tips);
});
effects.bubbles(at(0, -2, 6), 60);
effects.ring(at(0, 0, 8), v3(0, 0, 1), 2, 9, 2, v3(0.1, 0.8, 1), { speed: 6 });
effects.sparks(60, () => [
  at(0, 0, 0),
  v3(sin(Math.random() * 6) * 8, Math.random() * 8, cos(Math.random() * 6) * 8),
  2,
  v3(1, 0.5, 0.1),
  0.25,
]);
run(0.8);
view(-22, 9, -8, 60, 0, 1, 3);
await snap('mix');
effects.sonar(at(0, 0, 6), v3(0, 0, 1), 1400);
run(0.35);
view(-120, 90, -160, 60, 0, 0, 160);
await snap('sonar');
done();
