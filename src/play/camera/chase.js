// The view of the player: from behind and over one shoulder, so that you see the flank. It changes sides when you turn, so that the free part of the
// picture is where you go.
import { CAMERA } from '../../config.js';
import { abs, clamp, damp, PI, tan, v3 } from '../../core/math.js';
import { prefs } from '../../core/store.js';
import { view as screen } from '../../render/quality.js';
import { camera } from '../../render/stage.js';

const LONG = 18; // seconds over the same shoulder
const TURNING = 0.3; // how hard you have to turn until it changes over
const AHEAD = 60; // units before the animal that it looks at

/** @param {import('./rig.js').Rig} rig */
export function createChase(rig) {
  const { flight, forward, above } = rig;
  const shoulder = { now: 1, goal: 1, seconds: 0 };
  const a = v3();
  const b = v3();

  function chooseShoulder(dt, touch) {
    shoulder.seconds += dt;
    if (abs(flight.yaw) > TURNING) {
      shoulder.goal = flight.yaw < 0 ? 1 : -1;
      shoulder.seconds = 0;
    } else if (shoulder.seconds > LONG) {
      shoulder.goal = -shoulder.goal;
      shoulder.seconds = 0;
    }
    if (prefs.calm || touch) shoulder.goal = 1;
    shoulder.now = damp(shoulder.now, shoulder.goal, 0.75, dt);
  }
  return (dt, { singing, touch }) => {
    rig.follow(3.3, dt);
    chooseShoulder(dt, touch);
    const { size, lens } = rig;
    const rush = clamp(flight.fast * 0.6 + flight.boost * 0.45);
    const back = ((screen.tall ? CAMERA.backTall : CAMERA.back) + rush * (prefs.calm ? 2 : 6) + (singing ? 3 : 0)) * size;
    const wide = (tan((lens * PI) / 360) * screen.width) / screen.height;
    rig.spot(a, shoulder.now * back * wide * CAMERA.side, CAMERA.height * size + back * 0.14, -back);
    rig.outside(a);
    b.copy(a)
      .addScaledVector(forward, AHEAD)
      .addScaledVector(above, -AHEAD * CAMERA.tilt);
    rig.tremble(a);
    camera.position.copy(a);
    camera.up.copy(above).applyAxisAngle(forward, prefs.calm ? 0 : flight.yaw * -0.08);
    camera.lookAt(b);
    camera.fov = lens + (prefs.calm ? 0 : rush * 13);
  };
}
