// The camera in your hands: turn it round the animal and bring it closer. While you steer it comes back behind the animal by itself. While the animal
// swims on its own it stays where you put it, until you give it back to the film.
import { Matrix4, Quaternion } from 'three';
import { abs, asin, atan2, clamp, cos, damp, exp, lerp, sin, v3 } from '../../core/math.js';

const STEEPEST = 1.4; // radians up or down. Right above the animal nobody knows any more where left is
const ZOOM = [0.42, 5]; // times the usual distance
const FAR = 15; // units of the usual distance on autopilot, for a humpback
const FOLLOWS = 18; // how fast the picture follows the hand, as a rate per second
const WAITS = 1.6; // seconds after the last touch until it goes back while you steer
const RETURNS = 1.5; // how fast it does that
const LEVELS = 1.2; // how fast it finds a new up on the way round a world
const TURNS = 5; // how fast it turns to the animal when it has just left the film

/** Angles and distance that follow a hand a little later. yaw: radians to the right, pitch: up, zoom: times the usual distance */
function createLook() {
  const goal = { yaw: 0, pitch: 0, zoom: 1 };
  const look = {
    yaw: 0,
    pitch: 0,
    zoom: 1,
    set(yaw, pitch, zoom) {
      Object.assign(goal, { yaw, pitch: clamp(pitch, -STEEPEST, STEEPEST), zoom: clamp(zoom, ...ZOOM) });
      Object.assign(look, goal);
    },
    move({ x, y, zoom }) {
      goal.yaw += x;
      goal.pitch = clamp(goal.pitch + y, -STEEPEST, STEEPEST);
      goal.zoom = clamp(goal.zoom * zoom, ...ZOOM);
    },
    follow(dt) {
      for (const key of Object.keys(goal)) look[key] = damp(look[key], goal[key], FOLLOWS, dt);
    },
    /** back to the middle, the shorter way round. share: how much is left of the way */
    comeBack(share) {
      const turns = goal.yaw - atan2(sin(goal.yaw), cos(goal.yaw));
      look.yaw -= turns;
      goal.yaw = (goal.yaw - turns) * share;
      goal.pitch *= share;
    },
  };
  return look;
}

/** @param {import('./rig.js').Rig} rig */
export function createFree(rig) {
  const { flight, camera } = rig;
  const behind = createLook(); // while you steer: how far it is turned away from its place behind the animal
  const around = createLook(); // on autopilot: where it stands, seen from `ground`
  const ground = new Quaternion(); // keeps its direction, however the animal turns. Its y is up
  const past = { turn: new Quaternion(), lens: 50, left: 0 }; // how the last picture looked past the animal. left: how much of that is still to see
  let isYours = false; // the film has to wait
  let isOrbiting = false;
  let still = 0; // seconds since somebody touched it
  const up = v3();
  const out = v3();
  const side = v3();
  const m = new Matrix4();
  const q = new Quaternion();
  const level = new Quaternion();

  /** it goes on from where the camera is now */
  function beginOrbit() {
    up.copy(flight.up).normalize();
    out.subVectors(camera.position, flight.animal.position);
    const far = out.length() || 1;
    const pitch = asin(clamp(out.dot(up) / far, -1, 1));
    out.addScaledVector(up, -out.dot(up));
    if (out.lengthSq() < 1e-6) out.copy(rig.forward).negate().addScaledVector(up, rig.forward.dot(up));
    out.normalize();
    ground.setFromRotationMatrix(m.makeBasis(side.crossVectors(up, out).normalize(), up, out));
    around.set(0, pitch, far / (FAR * rig.size));
    past.turn.copy(camera.quaternion);
    past.lens = camera.fov;
    lookAtIt();
    past.turn.premultiply(q.copy(camera.quaternion).invert());
    past.left = 1;
    isOrbiting = true;
  }
  function lookAtIt() {
    camera.up.copy(up);
    camera.lookAt(flight.animal.position);
  }
  /** what is up changes on the way round a world. The picture follows without a jerk */
  function keepLevel(dt) {
    up.set(0, 1, 0).applyQuaternion(ground);
    q.setFromUnitVectors(up, out.copy(flight.up).normalize());
    ground.premultiply(level.identity().slerp(q, 1 - exp(-dt * LEVELS))).normalize();
    up.set(0, 1, 0).applyQuaternion(ground);
  }
  /** out of the ground of a world, with the animal still in the picture */
  function liftOut(p) {
    out.subVectors(camera.position, p).normalize();
    rig.outside(camera.position);
    side.subVectors(camera.position, p).normalize();
    camera.quaternion.premultiply(q.setFromUnitVectors(out, side));
  }

  return {
    /** it stands where you put it, and the film has to wait */
    get isYours() {
      return isYours;
    },
    /** What the hands ask for, see input/eyes.js. auto: the animal swims by itself. Returns true if they have just taken the camera from the film */
    take(wish, auto, dt) {
      const isMoved = wish.x !== 0 || wish.y !== 0 || wish.zoom !== 1;
      still = isMoved || wish.held ? 0 : still + dt;
      if (!isMoved) return false;
      const isNew = auto && !isYours;
      if (isNew) isYours = true;
      if (auto && !isOrbiting) beginOrbit();
      (auto ? around : behind).move(wish);
      return isNew;
    },
    /** Turns the finished view of the player round the animal, as a whole */
    turnRound(dt, isSteering) {
      if (isOrbiting) behind.set(0, 0, behind.zoom);
      isOrbiting = false;
      if (isSteering && still > WAITS) behind.comeBack(exp(-dt * RETURNS));
      behind.follow(dt);
      const { yaw, pitch, zoom } = behind;
      if (abs(yaw) + abs(pitch) + abs(zoom - 1) < 1e-4) return;
      q.setFromAxisAngle(rig.above, -yaw).multiply(level.setFromAxisAngle(rig.right, -pitch));
      const p = flight.animal.position;
      camera.position.sub(p).applyQuaternion(q).multiplyScalar(zoom).add(p);
      camera.quaternion.premultiply(q);
      liftOut(p);
    },
    /** the animal in the middle, and you turn round it */
    orbit(dt) {
      if (!isOrbiting) beginOrbit();
      rig.follow(1.5, dt);
      keepLevel(dt);
      around.follow(dt);
      const { yaw, pitch, zoom } = around;
      const p = flight.animal.position;
      out.set(0, 0, 1).applyQuaternion(ground).applyAxisAngle(up, -yaw).multiplyScalar(cos(pitch)).addScaledVector(up, sin(pitch));
      camera.position.copy(p).addScaledVector(out, zoom * FAR * rig.size);
      rig.outside(camera.position);
      lookAtIt();
      past.left *= exp(-dt * TURNS);
      camera.quaternion.multiply(level.identity().slerp(past.turn, past.left));
      camera.fov = lerp(rig.lens, past.lens, past.left);
    },
    /** back behind the animal, and back to the film */
    giveBack() {
      isYours = isOrbiting = false;
      behind.set(0, 0, 1);
    },
  };
}
