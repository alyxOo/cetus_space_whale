// How the body of a calf follows its place: a soft spring in the water of its mother, a nose that points along its way, and never through her or her fins.
import { Vector3 } from 'three';
import { clamp, damp, exp, max, min } from '../../core/math.js';
import { clearance, closeness, createMotion, share, spring, steer, trace } from '../steering.js';
import { SMALLEST_GAP } from './berth.js';

const moved = new Vector3();
const nose = new Vector3();
const up = new Vector3();

/** @param {import('./pair.js').Pair} pair */
export function createSwimmer(pair) {
  const { L } = pair;
  const motion = createMotion({ level: 1.6 });
  const local = new Vector3(); // from the mother's middle to the calf, in her water
  const drift = new Vector3(); // how fast that changes
  const away = new Vector3(); // how far it has given way to somebody else, in her water

  /** moves the body by `moved`, a way in the world */
  function shift() {
    pair.body.position.add(moved);
    local.add(pair.inward(moved));
  }
  /** never inside her body, whatever she does. Returns the free water between the two */
  function leaveHer() {
    const least = SMALLEST_GAP * L;
    for (let i = 0; i < 2; i++) {
      const touch = closeness(pair.mother, pair.body);
      if (touch.gap >= least) return touch.gap;
      moved.set(touch.x, touch.y, touch.z).multiplyScalar(least - touch.gap);
      shift();
    }
    return least;
  }
  /** and out of her fins, softly, for they move */
  function leaveFins(dt, playing) {
    const fins = clearance(trace(pair.hers), trace(pair.its), -L, (playing ? 0.04 : 0.003) * L);
    if (fins.lack <= 0) return;
    moved.set(fins.x, fins.y, fins.z).multiplyScalar(min(fins.lack, 0.12 * L) * share(playing ? 14 : 7, dt));
    shift();
  }

  const swimmer = {
    motion,
    behind: 0, // how far it still is from where it should be, in units
    /** it is at this point at once. goal: seen from the middle of the mother */
    jump(goal) {
      motion.yaw = motion.lift = motion.twist = 0;
      local.copy(goal);
      drift.set(0, 0, 0);
      away.set(0, 0, 0);
      pair.put(local);
    },
    /** she carries it along, and it does not swim */
    keepPlace() {
      pair.put(local);
    },
    /** where it is, seen from her middle. For another mother its way begins here */
    look() {
      away.set(0, 0, 0);
      swimmer.behind = L;
      return pair.seen(pair.body.position, local);
    },
    /** out of the way of others, and slowly back again. push: how fast they ask for that, in units a second. Returns the detour */
    giveWay(push, dt) {
      away.addScaledVector(pair.inward(push.clampLength(0, 2 * L)), 1.5 * dt);
      return away.multiplyScalar(exp(-0.8 * dt)).clampLength(0, 0.8 * L);
    },
    /**
     * One step toward a point that is seen from her middle. stiffness: how closely it follows. playing: it swims for itself. nod: how far it wants to
     * point its nose up at her. Returns the free water between the two
     */
    follow(goal, dt, { stiffness, playing, nod }) {
      const { mother, body, frame } = pair;
      moved.copy(local);
      spring(local, drift, goal, stiffness, dt);
      swimmer.behind = goal.distanceTo(local);
      moved.sub(local).multiplyScalar(-1 / max(dt, 1e-4));
      pair.put(local);

      // the nose follows its own way through the water: along with her, plus what it does by itself
      const flow = clamp(mother.speed, 5, 30);
      nose.copy(moved).applyQuaternion(frame).addScaledVector(mother.forward, flow);
      const pace = min(nose.length(), 2 * flow);
      up.set(0, 1, 0).applyQuaternion(frame);
      pair.tilt = damp(pair.tilt, nod, 2, dt);
      if (nose.lengthSq() < 1) nose.copy(mother.forward);
      nose.normalize().addScaledVector(up, pair.tilt).normalize();
      motion.most = playing ? 3.4 : 6;
      motion.grip = playing ? 3 : 7;
      steer(body, motion, nose, up, dt);
      body.speed = playing ? pace : mother.speed;

      const gap = leaveHer();
      leaveFins(dt, playing);
      return gap;
    },
  };
  return swimmer;
}
