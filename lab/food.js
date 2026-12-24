// krill, fish, squid, a gate and rocks, with a stand-in world
import { done, look, scene, shared, snap, THREE } from './kit.js';
import { createKrill } from '../src/world/krill.js';
import { createGates } from '../src/world/gates.js';
import { createRocks } from '../src/world/rocks.js';
import { chance } from '../src/core/random.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const bodies = [
  { id: 'a', kind: 'planet', position: v(0, -1300, 0), radius: 1200, ring: null },
  { id: 'b', kind: 'planet', position: v(0, 2000, 15000), radius: 1200, ring: null },
];
const world = {
  voyage: { main: ['a', 'b'] },
  bodies,
  clouds: [],
  nearest: (p) => bodies.reduce((m, b) => (b.position.distanceTo(p) - b.radius < m.position.distanceTo(p) - m.radius ? b : m)),
  altitude: (p, b) => p.distanceTo(b.position) - b.radius,
  room: (p) => world.altitude(p, world.nearest(p)),
};
shared.uT.value = 40;
const krill = createKrill(world, scene);
const eye = v(0, 0, 0);
const hunter = {
  mouth: v(0, 0, 0),
  forward: v(0, 0, 1),
  right: v(-1, 0, 0),
  up: v(0, 1, 0),
  velocity: v(0, 0, 40),
  point: v(0, 0, 8),
  length: 12.6,
  open: 0,
  herding: false,
  onEat() {},
};
for (let i = 0; i < 60; i++) krill.update(1 / 30, eye, hunter);
const t0 = performance.now();
for (let i = 0; i < 300; i++) krill.update(1 / 30, eye, hunter);
console.log('krill update', ((performance.now() - t0) / 300).toFixed(3), 'ms, awake swarms', krill.swarms.filter((s) => s.left).length);
const swarm = krill.nearest(eye);
const c = swarm.center;
for (const kind of ['krill', 'fish', 'squid']) {
  krill.setPrey(kind);
  const from = c.clone().add(v(4, 3, -9));
  for (let i = 0; i < 20; i++) krill.update(1 / 30, from, null);
  look(from.toArray(), c.toArray(), 40);
  await snap(kind);
}
// herding and gulping
krill.setPrey('krill');
hunter.mouth.copy(c).add(v(0, 0, -30));
hunter.point.copy(hunter.mouth).add(v(0, 0, 9));
hunter.herding = true;
hunter.velocity.set(0, 0, 0);
for (let i = 0; i < 90; i++) krill.update(1 / 30, hunter.mouth, hunter);
console.log('herded', krill.herded, 'in reach', krill.inReach);
look(
  hunter.mouth
    .clone()
    .add(v(18, 8, -14))
    .toArray(),
  hunter.point.toArray(),
  50,
);
await snap('herded');
hunter.herding = false;
hunter.open = 1;
let eaten = 0;
hunter.onEat = () => eaten++;
for (let i = 0; i < 45; i++) krill.update(1 / 30, hunter.mouth, hunter);
console.log('eaten in 1.5 s', eaten);
const gates = createGates(world, scene);
gates.update(1, eye);
const rocks = createRocks(world, scene);
for (let i = 0; i < 900; i++) rocks.update(1 / 30, eye, v(0, 0.2, 1).normalize());
console.log('gates', gates.list.length, 'rocks', rocks.list.filter((r) => r.radius).length, chance() < 2);
const g = gates.list[0];
look(
  g.position
    .clone()
    .addScaledVector(g.direction, -90)
    .add(v(20, 10, 0))
    .toArray(),
  g.position.toArray(),
  50,
);
await snap('gate');
const rock = rocks.list.filter((r) => r.radius > 4)[0];
if (rock) {
  look(
    rock.position
      .clone()
      .add(v(rock.radius * 2.5, rock.radius, -rock.radius * 3))
      .toArray(),
    rock.position.toArray(),
    45,
  );
  await snap('rock');
}
done();
