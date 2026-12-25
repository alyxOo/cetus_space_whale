// What all views of the camera share: where the animal is and how large it is, a frame that turns after it a little late, the angle of the lens, a hand
// that trembles, and the rule that nobody ever looks out from inside a world.
import { Quaternion } from 'three';
import { now } from '../../core/clock.js';
import { clamp, exp, max, PI, sin, tan, v3 } from '../../core/math.js';
import { prefs } from '../../core/store.js';

const CALMS = 3; // how fast a tremble fades, as a rate per second
const WIDE = 66; // degrees that the picture shows from side to side
const TALL = 47; // the same on a phone that is held upright

/** @typedef {ReturnType<typeof createRig>} Rig */

/** camera: of three.js. screen: { width, height, tall }, see render/quality.js */
export function createRig({ world, flight, camera, screen }) {
  const heading = new Quaternion();
  const forward = v3(0, 0, 1);
  const above = v3(0, 1, 0);
  const right = v3(-1, 0, 0);
  const a = v3();
  let shaking = 0;

  const rig = {
    world,
    flight,
    camera,
    screen,
    forward,
    above,
    right,
    /** 1 is a humpback. Everything here is as far away as the animal is large */
    get size() {
      return flight.animal.spec.view;
    },
    /** the usual angle of the lens, in degrees from top to bottom */
    get lens() {
      const aspect = screen.width / screen.height;
      const wide = (2 * Math.atan(tan(((aspect > 1 ? WIDE : TALL) * PI) / 360) / aspect) * 180) / PI;
      return clamp(aspect > 1.25 ? 56 : wide, 48, 82);
    },
    /** moves a place out of the world that it is in */
    outside(p) {
      const body = world.nearest(p);
      if (!body) return p;
      const least = body.kind === 'star' ? body.radius * 0.06 : max(1.4, 7 * rig.size);
      const height = world.exactAltitude(p, body);
      if (height < least) p.addScaledVector(a.subVectors(p, body.position).normalize(), least - height);
      return p;
    },
    /** the frame turns after the animal. rate: how fast */
    follow(rate, dt) {
      heading.slerp(flight.animal.heading, 1 - exp(-dt * rate));
      forward.set(0, 0, 1).applyQuaternion(heading);
      above.set(0, 1, 0).applyQuaternion(heading);
      right.set(-1, 0, 0).applyQuaternion(heading);
    },
    /** no delay: the frame looks where the animal looks */
    catchUp: () => heading.copy(flight.animal.heading),
    /** a place beside the animal, in units: to its right, above it, before it */
    spot: (out, x, y, z) =>
      out.copy(flight.animal.position).addScaledVector(right, x).addScaledVector(above, y).addScaledVector(forward, z),

    /**
     * On the way from one picture to the next. turn: how the camera looked in the last step, it gets a little closer to how it looks now. The steps follow
     * each other, because the shortest way straight from the first picture to the last flips over as soon as the two look in opposite directions
     * @param {Quaternion} turn @param {number} before  the share of the way that lies behind @param {number} after  and after this step
     */
    turnOn(turn, before, after) {
      turn.slerp(camera.quaternion, before < 1 ? (after - before) / (1 - before) : 1);
      camera.quaternion.copy(turn);
    },

    /** something heavy has happened */
    shake(strength) {
      if (!prefs.calm) shaking = max(shaking, strength);
    },
    settle: (dt) => (shaking *= exp(-dt * CALMS)),
    tremble(p) {
      if (shaking < 0.01) return;
      const t = now();
      p.add(a.set(sin(t * 61), sin(t * 53 + 1), sin(t * 47 + 2)).multiplyScalar(shaking * 0.5 * rig.size));
    },
  };
  return rig;
}
