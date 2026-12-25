// You, your calf and a wild group near a planet. options: me, them, mood, seconds, zoom, call=1 (you call them twice), watch=1 (the camera looks at them)
import { camera, done, look, options, shared, snap, THREE } from './kit.js';
import { advanceClock } from '../src/core/clock.js';
import { createLife } from '../src/life/life.js';
import { createAnimal } from '../src/life/animal.js';
import { begin, settle } from '../src/life/groups.js';
import { spinBody } from '../src/life/steering.js';
import { createEffects } from '../src/world/effects.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(-90000, 60000, 50000);
const me = options.me ?? 'humpback';
const them = options.them ?? 'dolphin';
const body = {
  id: 'p',
  name: 'Planet',
  kind: 'planet',
  position: new THREE.Vector3(0, -1300, 0),
  radius: 1200,
  sleeps: false,
  awake: true,
};
const world = {
  voyage: { id: 'lab', homes: { [them]: 'p' } },
  bodies: [body],
  clouds: [],
  nearest: () => body,
  altitude: (p, b) => p.distanceTo(b.position) - b.radius,
};
const silent = new Proxy({}, { get: () => () => 0 });
const effects = createEffects();
const life = createLife(world, effects, silent, { phenomena: [] });
const log = [];
for (const e of ['answer', 'join', 'leave', 'meet'])
  life.on(e, (d) => log.push(e + ' ' + (d.species ?? d.animal?.species ?? d.group?.species)));
const player = createAnimal(me, { seed: 4, detail: 'high' });
player.speed = 40;
player.position.set(0, 0, 0);
life.setPlayer(player);
const group = life.groups.find((g) => g.species === them);
group.centre.copy(player.position).add(new THREE.Vector3(60, 0, 60));
group.goal.copy(group.centre).add(new THREE.Vector3(0, 0, 200));
settle(group);
if (options.mood) begin(group, options.mood, 1e9);
const dt = 1 / 30;
let t = 0;
const eye = new THREE.Vector3();
function step(n) {
  for (let i = 0; i < n; i++) {
    t += dt;
    advanceClock(dt);
    const yaw = 0.12 * Math.sin(t * 0.3);
    spinBody(player, yaw * dt, 0, 0);
    player.lean = -yaw * 0.5;
    player.swim(dt, { yaw, lift: 0 });
    player.position.addScaledVector(player.forward, player.speed * dt);
    player.place();
    eye
      .copy(player.position)
      .addScaledVector(player.forward, -22)
      .add(new THREE.Vector3(9, 5, 0));
    camera.position.copy(eye);
    life.update(dt, player);
    effects.update(dt, { velocity: player.forward });
  }
}
const seconds = Number(options.seconds ?? 6);
step(30);
if (options.call) {
  life.hear({ from: player.position, species: me, kind: 'call', strength: 1 });
  step(30 * 9);
  life.hear({ from: player.position, species: me, kind: 'call', strength: 1 });
}
step(seconds * 30);
const L = player.length * Number(options.zoom ?? 1);
const c = player.position;
const at = options.watch ? group.members[0].body.position : c;
const f = options.watch ? group.members[0].body.forward : player.forward;
const s = options.watch ? group.L * Number(options.zoom ?? 1) : L;
look([at.x + s * 1.5, at.y + s * 0.25, at.z + s * 0.9], [at.x, at.y - s * 0.05, at.z], 46);
const what = options.mood ?? (options.call ? 'call' : 'swim');
await snap([me, them, what, 'side'].join('-'));
look([at.x - f.x * s * 1.7 + s * 0.5, at.y + s * 0.45, at.z - f.z * s * 1.7], [at.x + f.x * s, at.y, at.z + f.z * s], 60);
await snap([me, them, what, 'behind'].join('-'));
console.log(
  log.join(', '),
  '| mood',
  group.mood,
  group.shape,
  'drawn',
  life.groups.filter((g) => g.dressed).length,
  'calf',
  life.calf && life.calf.position.distanceTo(c).toFixed(1),
);
done();
