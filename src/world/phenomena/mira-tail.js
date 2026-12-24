// The river of gas that Mira leaves behind. Here it leads to the next world, and it carries you there.
import { v3 } from '../../core/math.js';
import { createGroup, disposeGroup } from './kit.js';
import { createTail } from './tail.js';

export function miraTail({ from, to }, { random, world }) {
  const star = world?.bodies.find((b) => b.id === from) ?? { position: v3(-15028, 2600, -3434), radius: 1500, wake: 1 };
  const goal = world?.bodies.find((b) => b.id === to) ?? { position: v3(-25211, -2600, -14008), radius: 1100 };
  const group = createGroup();
  const line = goal.position.clone().sub(star.position);
  const way = line.clone().normalize();
  const start = star.position.clone().addScaledVector(way, star.radius * 0.9);
  const axis = goal.position
    .clone()
    .addScaledVector(way, -goal.radius * 2.1)
    .sub(start);
  const side = v3()
    .crossVectors(way, v3(0, 1, 0))
    .normalize();
  const up = v3().crossVectors(side, way);
  const FLOW = 330;
  const tail = createTail(random, {
    parent: group,
    from: start,
    axis,
    side,
    up,
    bend: { wave: 1300, arch: 1500 },
    wide: [star.radius * 0.45, 760],
    tint: ['vec3(1.,.55,.14)', 'vec3(1.,.07,.28)', 'vec3(.24,.14,1.)'],
    flow: FLOW,
    count: [1500, 3200, 5200],
    sparks: 5,
    puffs: 520,
  });
  const middle = v3();
  const flow = v3();
  const position = tail.place(0.35, v3());
  return {
    group,
    position,
    sight: 60000,
    update(dt, eye) {
      // a sleeping star has no tail yet
      tail.uniforms.uStrength.value = 0.12 + 0.88 * (star.wake ?? 1);
      const spot = tail.at(eye, middle);
      // the landmark is wherever the river is nearest to you
      position.copy(tail.place(Math.min(0.9, Math.max(0.06, spot.t)), middle));
      tail.along(Math.min(1, Math.max(0, spot.t)), flow);
      tail.drift.copy(flow).multiplyScalar(FLOW * 0.4);
    },
    current(p, out) {
      const spot = tail.at(p, middle);
      if (spot.depth > 0)
        out
          .addScaledVector(tail.along(spot.t, flow), FLOW * spot.depth * tail.uniforms.uStrength.value)
          .addScaledVector(middle.sub(p), 0.12 * spot.depth);
      return out;
    },
    room: (p) => 420 + tail.at(p, middle).distance,
    dispose: () => disposeGroup(group),
  };
}
