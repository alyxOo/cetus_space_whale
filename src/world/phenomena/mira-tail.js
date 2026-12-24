// The river of gas that Mira leaves behind. Here it leads to the next world, and it carries you there.
import { max, min, v3 } from '../../core/math.js';
import { createGroup, disposeGroup } from './parts/space.js';
import { createTail } from './parts/tail.js';

const FLOW = 420; // units a second

/** from: id of the star, to: id of the world that its tail leads to */
export function miraTail({ from, to, scale }, { random, world }) {
  const [star, goal] = [from, to].map((id) => world.bodies.find((body) => body.id === id));
  const way = v3().subVectors(goal.position, star.position).normalize();
  // it leaves the star on the side of the next world and ends in front of that
  const group = createGroup(star.position.clone().addScaledVector(way, star.radius * 0.9), scale);
  const axis = goal.position
    .clone()
    .addScaledVector(way, goal.radius * -2.1)
    .sub(group.position)
    .divideScalar(scale);
  const side = v3()
    .crossVectors(way, v3(0, 1, 0))
    .normalize();
  const tail = createTail(random, {
    parent: group,
    axis,
    side,
    up: v3().crossVectors(side, way),
    bend: { wave: 1300, arch: 1500 },
    wide: [(star.radius * 0.6) / scale, 760],
    tint: ['vec3(1.,.55,.14)', 'vec3(1.,.07,.28)', 'vec3(.24,.14,1.)'],
    flow: FLOW,
    count: [1500, 3200, 5200],
    sparks: 5,
    puffs: 520,
    drawn: 40,
    glow: 0.8,
  });
  const middle = v3();
  const flow = v3();
  const position = v3();
  /** the landmark is wherever the river is nearest to you */
  const meet = (t) => group.localToWorld(tail.place(min(0.9, max(0.06, t)), position));
  meet(0.35);
  return {
    group,
    position,
    update(dt, eye) {
      // a sleeping star has no tail yet
      tail.uniforms.uStrength.value = 0.12 + 0.88 * star.wake;
      const { t } = tail.at(eye);
      meet(t);
      tail.along(min(1, max(0, t)), tail.drift).multiplyScalar(FLOW * 0.4);
    },
    current(p, out) {
      const spot = tail.at(p, middle);
      if (spot.depth > 0)
        out
          .addScaledVector(tail.along(spot.t, flow), FLOW * spot.depth * tail.uniforms.uStrength.value)
          .addScaledVector(middle.sub(p), 0.12 * spot.depth);
      return out;
    },
    room: (p) => 420 + tail.at(p).distance,
    dispose: () => disposeGroup(group),
  };
}
