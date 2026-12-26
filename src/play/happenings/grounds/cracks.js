// Cracks that run through ice: they shoot ahead, bend, fork and end in a point. What stays behind of them is a mark on the ground.
import { min, TAU, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';

const MOST = 40; // that run at once
/** units from one bend to the next for a humpback, how far they bend, in radians, how often they fork at a bend, and units a second */
const RUNS = { step: 4.6, bends: 0.42, forks: 0.16, speed: [130, 300] };

/** marks(): see world/bodies/marks.js, player(): the animal that you are. All sizes are for a humpback, unless something else is said */
export function createCracks({ marks, player }) {
  /** at: from the middle of the world, way: where it runs, left: units to go. Below 0 it has got there. on: the marks of its voyage */
  const cracks = Array.from({ length: MOST }, () => ({ at: v3(), way: v3(), left: 0, speed: 0, wide: 0, due: 0, body: null, on: null }));
  let next = 0;
  const up = v3();
  const side = v3();
  const ahead = v3();
  const step = v3();
  const place = v3();

  /** a crack sets out. from: the way from the middle of the world to its beginning, toward: where it runs, reach: units */
  function crack(body, from, toward, { reach, wide, speed = chance.span(...RUNS.speed) }) {
    const { view } = player().spec;
    const one = cracks[(next = (next + 1) % MOST)];
    one.at.copy(from);
    one.way.copy(toward);
    Object.assign(one, { body, on: marks(), left: reach * view, wide: wide * view, speed: speed * view ** 0.6, due: 0 });
  }
  function run(one, dt) {
    const { view } = player().spec;
    const { body, at, way } = one;
    const far = RUNS.step * view;
    one.due += min(one.speed * dt, one.left + far);
    while (one.due > far && one.left > 0) {
      one.due -= far;
      one.left -= far;
      up.copy(at).normalize();
      way
        .addScaledVector(up, -way.dot(up))
        .normalize()
        .applyAxisAngle(up, chance.span(-1, 1) * RUNS.bends);
      const long = far * chance.span(0.7, 1.3);
      at.add(step.copy(way).multiplyScalar(long));
      const thin = min(1, one.left / (14 * view)); // it ends in a point
      if (thin <= 0.05) break;
      marks().add(body, place.copy(body.position).add(at), {
        kind: 'crack',
        wide: one.wide * (0.45 + 0.55 * thin),
        strength: 0.55 + 0.45 * thin,
        along: step,
      });
      if (one.left > 20 * view && chance() < RUNS.forks) {
        ahead.copy(way).applyAxisAngle(up, (chance() < 0.5 ? -1 : 1) * chance.span(0.5, 1.1));
        crack(body, at, ahead, { reach: (one.left / view) * chance.span(0.2, 0.5), wide: (one.wide / view) * 0.7 });
      }
    }
  }
  /** so many cracks that run away from a place on all sides. from: units from its middle where they begin */
  function star(body, at, count, { from = 0, reach, wide }) {
    const { view } = player().spec;
    up.copy(at).normalize();
    side.crossVectors(up, player().forward).normalize();
    const turn = chance() * TAU;
    for (let i = 0; i < count; i++) {
      const angle = turn + ((i + chance.span(-0.3, 0.3)) / count) * TAU;
      const toward = v3().copy(side).applyAxisAngle(up, angle);
      crack(body, step.copy(at).addScaledVector(toward, from), toward, {
        reach: (reach / view) * chance.span(0.5, 1.2),
        wide: wide * chance.span(0.6, 1.1),
      });
    }
  }
  /** cracks that run round a hole */
  function ring(body, at, far, share) {
    const { view } = player().spec;
    up.copy(at).normalize();
    side.crossVectors(up, player().forward).normalize();
    for (let i = 0; i < 5; i++) {
      if (chance() > share) continue;
      const toward = v3()
        .copy(side)
        .applyAxisAngle(up, ((i + chance()) / 5) * TAU);
      ahead.crossVectors(up, toward);
      const angle = chance.span(0.5, 1.1);
      // straight pieces, one after the other, so that it stays a ring
      for (let k = 0; k < 3; k++) {
        const from = toward.clone().applyAxisAngle(up, (k * angle) / 2);
        crack(body, step.copy(at).addScaledVector(from, far), ahead.crossVectors(up, from), {
          reach: (far * angle * 0.5) / view,
          wide: 0.32,
        });
      }
    }
  }

  return {
    crack,
    star,
    ring,
    /** @param {number} dt */
    update(dt) {
      for (const one of cracks) if (one.left > 0 && one.on === marks()) run(one, dt); // perhaps you have left, and are somewhere else
    },
  };
}
