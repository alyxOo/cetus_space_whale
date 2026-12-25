// What all views of the camera share: where the animal is and how large it is, a frame that turns after it a little late, the angle of the lens, a hand
// that trembles, the rule that nobody ever looks out from inside a world, and the way through the surface of a sea, after the animal and never slowly. The way
// through a hole in the ice stands in shaft.js.
import { Quaternion } from 'three';
import { now } from '../../core/clock.js';
import { abs, clamp, ease, exp, lerp, max, min, PI, sin, tan, v3 } from '../../core/math.js';
import { prefs } from '../../core/store.js';
import { createShaftWay } from './shaft.js';

const CALMS = 3; // how fast a tremble fades, as a rate per second
const WIDE = 66; // degrees that the picture shows from side to side
const TALL = 47; // the same on a phone that is held upright
const LEAST = { land: 7, floor: 3, roof: 2.4 }; // units above the ground, above the floor of a sea and below the ice over it, for a humpback
/**
 * The surface of a sea. So close to it the picture would be cut in two, so the camera is never closer (units, for a humpback). It follows as soon as the
 * animal is so deep (girths), and comes out when the animal does. passes: seconds that it takes, when the animal goes in flat and when it goes straight down,
 * because then its tail is still in the way. Whoever porpoises is not followed every time: it stays at least so many seconds, unless the animal is so many
 * girths away from the surface
 */
const SURFACE = { band: 1.5, follows: 1.6, passes: [0.2, 0.45], stays: 1.1, unless: 6 };

/** @typedef {ReturnType<typeof createRig>} Rig */

/** camera: of three.js. screen: { width, height, tall }, see render/quality.js */
export function createRig({ world, flight, camera, screen }) {
  const heading = new Quaternion();
  const forward = v3(0, 0, 1);
  const above = v3(0, 1, 0);
  const right = v3(-1, 0, 0);
  const moved = v3();
  const a = v3();
  let shaking = 0;
  let isBelow = false; // it belongs below the surface
  let stayed = 0; // seconds since that has changed
  let passed = 0; // how far it is on its way through, 0 above .. 1 below
  let side = 0; // where it has ended up in this frame, 1 above, -1 below, 0: nobody has asked yet
  const shaft = createShaftWay({ world, flight, size: () => rig.size, least: LEAST });

  /** height: of p above the water */
  function besideSurface(p, body, height) {
    const band = SURFACE.band * rig.size;
    const floor = height - world.exactRoom(p, body); // how high the solid ground is
    let goal = side ? side * max(band, side * height) : lerp(max(height, band), min(height, -band), ease(passed));
    if (abs(goal) < band) goal = passed < 0.5 ? band : -band;
    if (goal < 0) goal = max(goal, floor + max(1, LEAST.floor * rig.size));
    if (goal > -band) goal = max(goal, band, floor + leastOver(body)); // so close to a coast there is no room for it in the water
    side = goal < 0 ? -1 : 1;
    return p.addScaledVector(a.subVectors(p, body.position).normalize(), goal - height);
  }
  const leastOver = ({ kind, radius }) => (kind === 'star' ? radius * 0.06 : max(1.4, LEAST.land * rig.size));
  function moveOut(p, body) {
    if (body.ice && body.wake >= 1) return shaft.lead(p, body);
    const deep = world.sunk(p, body);
    if (deep > -Infinity) return besideSurface(p, body, -deep);
    const least = leastOver(body);
    const height = world.exactAltitude(p, body);
    return height < least ? p.addScaledVector(a.subVectors(p, body.position).normalize(), least - height) : p;
  }
  function followThrough(dt) {
    const { animal, sunk, altitude, up } = flight;
    const { follows, stays, unless } = SURFACE;
    const wasBelow = isBelow;
    stayed += dt;
    if (stayed > stays || max(sunk, altitude) > unless * animal.girth) isBelow = sunk > 0 && (isBelow || sunk > follows * animal.girth);
    if (isBelow !== wasBelow) stayed = 0;
    const seconds = lerp(...SURFACE.passes, abs(animal.forward.dot(up)));
    passed = clamp(passed + ((isBelow ? 1 : -1) * dt) / seconds);
    side = 0;
  }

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
    /** moves a place out of the world that it is in, and to that side of the surface of a sea where the animal is */
    outside(p) {
      const body = world.nearest(p);
      moved.copy(p);
      if (body) moveOut(p, body);
      moved.subVectors(p, moved);
      return p;
    },
    /**
     * So far outside() had to move the last place of this picture. Whatever glides on from the picture has to begin at the place where the camera wanted to be:
     * half way through a hole or a surface the same place would be moved once more, and the picture would jump
     */
    moved,
    /** the frame turns after the animal. rate: how fast */
    follow(rate, dt) {
      heading.slerp(flight.animal.heading, 1 - exp(-dt * rate));
      forward.set(0, 0, 1).applyQuaternion(heading);
      above.set(0, 1, 0).applyQuaternion(heading);
      right.set(-1, 0, 0).applyQuaternion(heading);
    },
    /** no delay: the frame looks where the animal looks, and it is on the same side of the water */
    catchUp() {
      heading.copy(flight.animal.heading);
      stayed = Infinity;
      followThrough(0);
      passed = isBelow ? 1 : 0;
      shaft.jump();
    },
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
    /** once in every frame, before anybody looks */
    settle(dt) {
      shaking *= exp(-dt * CALMS);
      moved.set(0, 0, 0);
      followThrough(dt);
      shaft.follow(dt);
    },
    tremble(p) {
      if (shaking < 0.01) return;
      const t = now();
      p.add(a.set(sin(t * 61), sin(t * 53 + 1), sin(t * 47 + 2)).multiplyScalar(shaking * 0.5 * rig.size));
    },
  };
  return rig;
}
