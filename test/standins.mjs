// A small world, food and an animal without any picture, to try out steering and the autopilot in Node.
import { Quaternion, Vector3 } from 'three';
import { chance } from '../src/core/random.js'; // the same dice as in the game, so that a test that is given a seed throws them the same way again
import { SPECIES } from '../src/data/species.js';
import { STARS } from '../src/data/constellation.js';
import { GROWTH } from '../src/data/scale.js';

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
    radius: (giants[id] ?? 1200) * GROWTH,
    highest: 0,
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
    sun: { position: v(-470000, 178000, -299000) },
    clouds: [],
    nearest: (p) => bodies.reduce((m, b) => (b.position.distanceTo(p) - b.radius < m.position.distanceTo(p) - m.radius ? b : m)),
    altitude: (p, b) => p.distanceTo(b.position) - b.radius,
    exactAltitude: (p, b) => world.altitude(p, b),
    exactRoom: (p, b) => world.altitude(p, b),
    clearance: (p, b) => world.altitude(p, b),
    headroom: () => Infinity,
    sunk: () => -Infinity,
    room: (p) => {
      const b = world.nearest(p);
      return world.altitude(p, b);
    },
    gasAt: () => 0,
    echo: () => [],
  };
  return world;
}
/** the worlds of a real voyage as plain balls, all of them awake or all of them asleep */
export function worldOf(voyage, awake = true) {
  const bodies = voyage.bodies.map((spec) => ({
    id: spec.id,
    name: spec.name,
    kind: spec.kind ?? 'planet',
    position: spec.at,
    radius: spec.radius,
    highest: 0,
    spec,
    sleeps: true,
    awake,
    wake: awake ? 1 : 0,
  }));
  const nearest = (p) =>
    bodies.reduce((most, b) => (b.position.distanceTo(p) - b.radius < most.position.distanceTo(p) - most.radius ? b : most));
  const altitude = (p, b) => p.distanceTo(b.position) - b.radius;
  return {
    voyage: { ...voyage, homes: { ...voyage.homes } },
    bodies,
    clouds: voyage.clouds,
    nearest,
    altitude,
    exactAltitude: altitude,
    exactRoom: altitude,
    echo: () => [],
    clearance: altitude,
    headroom: () => Infinity,
    sunk: () => -Infinity,
  };
}
/** swarms that turn up near the next world, as in world/swarms.js */
export function fakeSwarms(world, eye) {
  const swarms = Array.from({ length: 16 }, () => ({ center: v(1e9), born: 0, radius: 18, left: 0, food: { kind: 'krill' } }));
  let k = 0;
  return {
    list: swarms,
    inReach: 0,
    herded: 0,
    easiest: (swarm) => swarm.center,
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
        const way = v(chance() - 0.5, chance() - 0.5, chance() - 0.5)
          .normalize()
          .addScaledVector(forward, 0.75);
        way.addScaledVector(up, -way.dot(up)).normalize();
        const angle = (260 + chance() * 740) / (h + body.radius);
        s.center
          .copy(body.position)
          .addScaledVector(up, Math.cos(angle) * (body.radius * (body.kind === 'star' ? 1.14 : 1) + 100))
          .addScaledVector(way, Math.sin(angle) * (body.radius * (body.kind === 'star' ? 1.14 : 1) + 100));
        s.left = 64;
        s.born++;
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
/** two landmarks: one lies near the way, one carries whoever is inside round and round */
export function fakeLandmarks(world) {
  const [a, b, c] = world.bodies;
  const place = (id, position, radius) => ({ id, name: id, position, radius });
  const list = [
    place(
      'cloud',
      a.position
        .clone()
        .lerp(b.position, 0.5)
        .add(v(0, 9000, 0)),
      5000,
    ),
    place(
      'whirl',
      b.position
        .clone()
        .lerp(c.position, 0.5)
        .add(v(9000, 0, 9000)),
      6000,
    ),
  ];
  return {
    list,
    room: (p) => Math.min(...list.map((o) => 700 + Math.max(0, p.distanceTo(o.position) - o.radius))),
    current(p, out) {
      const { position, radius } = list[1];
      const from = v().subVectors(p, position);
      if (from.length() < radius) out.add(v(-from.z, 0, from.x).normalize().multiplyScalar(260));
      return out;
    },
    portal: () => null,
  };
}
/** rocks that turn up ahead near the worlds, as in world/rocks.js */
export function fakeRocks(world, animal) {
  const list = Array.from({ length: 90 }, () => ({ position: v(1e9), radius: 0 }));
  let k = 0;
  return {
    list,
    touch: (p, size) => list.find((o) => o.radius && o.position.distanceTo(p) < o.radius * 1.08 + size) ?? null,
    push: (rock) => (rock.radius = 0),
    step() {
      const rock = list[(k = (k + 1) % list.length)];
      if (rock.radius && rock.position.distanceTo(animal.position) < 2900) return;
      rock.position
        .set(chance() - 0.5, chance() - 0.5, chance() - 0.5)
        .normalize()
        .addScaledVector(animal.forward, 0.8)
        .normalize()
        .multiplyScalar(500 + chance() * 2000)
        .add(animal.position);
      const height = world.altitude(rock.position, world.nearest(rock.position));
      rock.radius = height > 40 && height < 3000 ? 3 + chance() * 14 : 0;
    },
  };
}
/** One wild animal of every kind, each near a world of its own. They answer when they are called from close by. answer(species) */
export function fakeLife(world, animal, answer) {
  const turn = new Quaternion();
  const up = v(0, 1, 0);
  const groups = Object.keys(SPECIES).map((species, i) => {
    const body = fakeAnimal(species);
    const home = world.bodies[i % world.bodies.length];
    body.position.copy(home.position).add(v(home.radius + 700, 200, 400));
    body.speed = 14;
    return { species, near: false, members: [{ body }], home, answerIn: 0 };
  });
  return {
    groups,
    hear() {
      for (const group of groups) if (group.members[0].body.position.distanceTo(animal.position) < 420) group.answerIn ||= 1.6;
    },
    step(dt) {
      for (const group of groups) {
        const { body } = group.members[0];
        // round and round over its home
        body.heading.multiply(turn.setFromAxisAngle(up, (body.speed / 500) * dt));
        body.axes();
        body.position.addScaledVector(body.forward, body.speed * dt);
        group.near = body.position.distanceTo(animal.position) < 2200;
        if (group.answerIn > 0 && (group.answerIn -= dt) <= 0) {
          group.answerIn = 0;
          answer(group.species);
        }
      }
    },
  };
}
