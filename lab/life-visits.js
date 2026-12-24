// who comes by within two minutes, without a picture. options: me, speed, seconds
import { camera, done, options, scene, shared, THREE } from './kit.js';
import { advanceClock } from '../src/core/clock.js';
import { createLife } from '../src/life/life.js';
import { createGhost, spinBody } from '../src/life/steering.js';
import { createAnimal } from '../src/life/animal.js';
import { createEffects } from '../src/world/effects.js';
import { startSky } from './life-sky.js';

startSky();
const speed = Number(options.speed ?? 60);
const body = { id: 'p', name: 'Planet', kind: 'planet', position: new THREE.Vector3(0, 0, 0), radius: 1200, sleeps: false, awake: true };
const far = {
  id: 'q',
  name: 'Far',
  kind: 'planet',
  position: new THREE.Vector3(20000, 0, 9000),
  radius: 900,
  sleeps: true,
  awake: false,
  wake: 0,
};
const world = {
  voyage: { id: 'lab', homes: { dolphin: 'p', orca: 'q', humpback: 'q' } },
  bodies: [body, far],
  clouds: [],
  nearest: (p) => (p.distanceTo(body.position) - 1200 < p.distanceTo(far.position) - 900 ? body : far),
  altitude: (p, b) => p.distanceTo(b.position) - b.radius,
};
const silent = new Proxy({}, { get: () => () => 0 });
const start = performance.now();
const life = createLife(world, createEffects(), silent, { phenomena: [] });
console.log(
  `made in ${(performance.now() - start).toFixed(0)} ms, ${life.groups.map((g) => g.species + ':' + g.members.length).join(' ')}`,
);
let t = 0;
const log = (text) => console.log(`${t.toFixed(0)} s  ${text}`);
for (const e of ['answer', 'join', 'leave', 'meet']) life.on(e, (d) => log(e + ' ' + (d.species ?? d.animal?.species ?? d.group?.species)));
const player = createAnimal(options.me ?? 'humpback', { seed: 4, detail: 'low' });
player.speed = speed;
player.position.set(0, 1330, 0);
life.setPlayer(player);
const dt = 1 / 30;
const moods = new Map();
let calls = 0;
for (let i = 0; i < Number(options.seconds ?? 120) * 30; i++) {
  t += dt;
  advanceClock(dt);
  const yaw = 0.2 * Math.sin(t * 0.2);
  spinBody(player, yaw * dt, 0, 0);
  // along the ground
  const up = player.position.clone().normalize();
  const lift = Math.max(-0.5, Math.min(0.5, (1330 - player.position.length()) * 0.01 - player.forward.dot(up) * 2));
  spinBody(player, 0, lift * dt, 0);
  player.position.addScaledVector(player.forward, speed * dt);
  player.place();
  camera.position.copy(player.position).addScaledVector(player.forward, -24).addScaledVector(up, 6);
  camera.up.copy(up);
  camera.lookAt(player.position);
  camera.updateMatrixWorld();
  life.update(dt, player);
  if (options.call && t > 15 + calls * 14)
    (calls++, life.hear({ from: player.position, species: player.species, kind: 'call', strength: 1 }));
  for (const g of life.groups) {
    const now = g.mood + (g.far < 650 ? ' close' : g.far < 1650 ? ' near' : ' far');
    if (moods.get(g) !== now && (g.far < 1650 || moods.get(g)?.includes('near')))
      log(`   ${g.id} ${now} ${g.far.toFixed(0)}${g.eager ? ' eager' : ''}`);
    moods.set(g, now);
  }
}
void scene;
void shared;
void createGhost;
done();
