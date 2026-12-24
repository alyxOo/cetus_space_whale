// A small world, food and an animal without any picture, to try out steering and the autopilot in Node.
import { Quaternion, Vector3 } from 'three';
import { SPECIES } from '../src/data/species.js';
import { STARS } from '../src/data/constellation.js';

const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export function fakeAnimal(species) {
  const spec = SPECIES[species];
  const animal = {
    species,
    spec,
    seed: 1,
    length: spec.length,
    girth: spec.length * 0.12,
    position: v(),
    heading: new Quaternion(),
    forward: v(0, 0, 1),
    up: v(0, 1, 0),
    right: v(-1, 0, 0),
    mouth: v(),
    gape: 0,
    pouch: 0,
    voice: 0,
    turned: 0,
    turnedGoal: 0,
    axes() {
      animal.forward.set(0, 0, 1).applyQuaternion(animal.heading);
      animal.up.set(0, 1, 0).applyQuaternion(animal.heading);
      animal.right.set(-1, 0, 0).applyQuaternion(animal.heading);
      animal.mouth.copy(animal.position).addScaledVector(animal.forward, animal.length * 0.4);
    },
    turnOver(halves, way) {
      animal.turnedGoal += Math.PI * halves * way;
    },
  };
  return animal;
}
export function fakeWorld() {
  const giants = { menkar: 3000, nuCeti: 2200, mira: 2600 };
  const bodies = Object.entries(STARS).map(([id, star]) => ({
    id,
    name: id,
    position: star.at,
    radius: giants[id] ?? 1200,
    kind: id === 'mira' ? 'star' : 'planet',
    main: !!star.main,
    sleeps: true,
    awake: false,
    wake: 0,
    facts: [],
  }));
  const world = {
    voyage: { id: 'cetus', main: Object.keys(STARS).filter((id) => STARS[id].main), homes: {} },
    bodies,
    clouds: [],
    nearest: (p) => bodies.reduce((m, b) => (b.position.distanceTo(p) - b.radius < m.position.distanceTo(p) - m.radius ? b : m)),
    altitude: (p, b) => p.distanceTo(b.position) - b.radius,
    room: (p) => {
      const b = world.nearest(p);
      return world.altitude(p, b);
    },
    gasAt: () => 0,
  };
  return world;
}
/** swarms that turn up near the next world, as in world/krill.js */
export function fakeKrill(world, eye) {
  const swarms = Array.from({ length: 16 }, () => ({ center: v(1e9), radius: 18, left: 0 }));
  let k = 0;
  return {
    swarms,
    inReach: 0,
    herded: 0,
    nearest(p, within = Infinity) {
      let best = null;
      for (const s of swarms) {
        const d = s.center.distanceTo(p);
        if (s.left > 20 && d < within) {
          within = d;
          best = s;
        }
      }
      return best;
    },
    step(forward, eat) {
      const s = swarms[(k = (k + 1) % 16)];
      const body = world.nearest(eye);
      const h = world.altitude(eye, body);
      if ((!s.left || s.center.distanceTo(eye) > 1600) && h < body.radius * 1.5) {
        const up = v().subVectors(eye, body.position).normalize();
        const way = v(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
          .normalize()
          .addScaledVector(forward, 0.75);
        way.addScaledVector(up, -way.dot(up)).normalize();
        const angle = (260 + Math.random() * 740) / (h + body.radius);
        s.center
          .copy(body.position)
          .addScaledVector(up, Math.cos(angle) * (body.radius * (body.kind === 'star' ? 1.14 : 1) + 100))
          .addScaledVector(way, Math.sin(angle) * (body.radius * (body.kind === 'star' ? 1.14 : 1) + 100));
        s.left = 64;
      }
      this.inReach = 0;
      for (const o of swarms)
        if (o.left && o.center.distanceTo(eye) < o.radius + 12) {
          this.inReach = 20;
          const n = Math.min(o.left, 3);
          o.left -= n;
          eat(n);
        }
    },
  };
}
