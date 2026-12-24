// No pictures: lets a swimmer pass through the currents and prints where it ends up.
import { done, shared } from './kit.js';
import { createPhenomena } from '../src/world/phenomena.js';
import { v3 } from '../src/core/math.js';
import { STARS } from '../src/data/constellation.js';

const world = {
  sun: { position: v3(-100000, 40000, -60000), radius: 5000 },
  bodies: Object.entries(STARS).map(([id, { at }]) => ({ id, position: at, radius: 1200, wake: 1 })),
};
const phenomena = createPhenomena({ id: 'cetus', seed: 1 }, world);
const find = (id) => phenomena.list.find((p) => p.id === id);
const swim = (from, aim, speed, seconds, follow) => {
  const p = from.clone();
  const flow = v3();
  let least = Infinity;
  let fastest = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    shared.uT.value += 1 / 60;
    phenomena.update(1 / 60, p, { position: p, forward: v3(0, 0, 1), voice: 0 });
    const heading = follow().sub(p);
    const d = heading.length();
    least = Math.min(least, d);
    phenomena.current(p, flow.set(0, 0, 0));
    const v = heading.normalize().multiplyScalar(speed).add(flow);
    fastest = Math.max(fastest, v.length());
    p.addScaledVector(v, 1 / 60);
  }
  return { p, least: Math.round(least), fastest: Math.round(fastest), end: Math.round(p.distanceTo(aim)) };
};
const hole = find('m77').position;
for (const start of [v3(2600, 0, 0), v3(0, 2600, 0), v3(-1500, 900, 1700)]) {
  const r = swim(hole.clone().add(start), hole, 104, 60, () => hole.clone());
  console.log('straight at the hole for a minute: nearest', r.least, 'fastest', r.fastest, 'ends at', r.end);
}
const comet = find('comet').thing;
const start = comet.position.clone().add(comet.position.clone().sub(shared.uSunP.value).normalize().multiplyScalar(1500));
const ride = swim(start, comet.position, 60, 40, () => comet.position.clone());
console.log('behind the comet for 40 s with speed 60: nearest', ride.least, 'fastest', ride.fastest, 'ends at', ride.end);
const visitor = find('visitor').position;
const push = swim(visitor.clone().add(v3(900, 200, 0)), visitor, 0, 30, () => visitor.clone());
console.log('resting next to the pulsar for 30 s: ends at', push.end);
done();
