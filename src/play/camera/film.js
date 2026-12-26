// While the animal swims by itself a film crew takes over: a list of shots that fit what is going on, and cuts that glide.
import { Quaternion } from 'three';
import { now } from '../../core/clock.js';
import { clamp, ease, exp, lerp, max, min, sin, sqrt, UP, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';

/**
 * place: right, up and forward of the animal, look: the point it looks at, both for a humpback. lens: angle of the view.
 * Without a place it is the view of the player. scenes: what the shot is good for, as the autopilot calls it
 */
const SHOTS = [
  { scenes: ['go', 'look', 'meet'], seconds: 11 },
  { place: [25, 2.5, 5], look: [0, 0, 1], lens: 46, scenes: ['go', 'eat', 'look', 'rest'] },
  { place: [-13, 0.6, 23], look: [0, -0.2, 1.5], lens: 44, scenes: ['go', 'eat'] },
  { place: [9, -12, 9], look: [0, 1, -1], lens: 58, scenes: ['go', 'eat'] },
  { place: [64, 24, -26], look: [0, 0, 10], lens: 42, scenes: ['look', 'rest'] },
  { place: [-24, -2, -7], look: [0, 0, 2], lens: 48, scenes: ['go', 'eat', 'look'] },
  { place: [4.6, 2.2, 6.8], look: [0.6, -0.2, 2.2], lens: 50, scenes: ['eat', 'rest'], seconds: 7 },
  { place: [1.7, 3, -7.2], look: [0.1, 0.8, 10], lens: 60, scenes: ['go', 'look'], seconds: 7 },
  { place: [-34, 5, 30], look: [0, 0, 0], lens: 40, scenes: ['go', 'rest'] },
  { place: [6, 14, -20], look: [0, -2, 16], lens: 62, scenes: ['go', 'look', 'meet'] },
];
const LONG = 10; // seconds of a shot
const SHORT = 4.5; // and at least so many, even if it does not fit any more
const CUT = 2.4; // seconds from one shot to the next
const TURNS = 0.8; // how fast it goes round two animals that change places, as a rate per second
const LOST = 260; // units, for a humpback. A camera that is farther away than this does not swim after it any more

/** @param {import('./rig.js').Rig} rig @param {(dt: number, how: object) => void} chase the view of the player, one of the shots */
export function createFilm(rig, chase) {
  const { world, flight, camera, screen, forward, above } = rig;
  let shot = SHOTS[0];
  let last = null;
  let seconds = 0;
  let view = null; // what the last picture showed: showWaking, showTwo or showShot
  const picture = { from: v3(), turn: new Quaternion(), lens: 50 }; // and how it was taken, seen from the animal
  const cut = { mix: 1, from: v3(), turn: new Quaternion(), lens: 50 };
  const place = v3(); // where the camera is, when it swims along by itself
  const across = v3(); // from one of two animals to the other, always away from the camera
  const a = v3();
  const b = v3();
  const c = v3();

  function keepPicture() {
    picture.from.copy(camera.position).sub(rig.moved).sub(flight.animal.position);
    picture.turn.copy(camera.quaternion);
    picture.lens = camera.fov;
  }
  /** glide from the last picture to whatever is shown from now on */
  function beginCut() {
    cut.from.copy(picture.from);
    cut.turn.copy(picture.turn);
    cut.lens = picture.lens;
    cut.mix = 0;
  }
  function nextShot(scene) {
    const fitting = SHOTS.filter((one) => one !== shot && one !== last && one.scenes.includes(scene));
    if (fitting.length) {
      beginCut();
      last = shot;
      shot = chance.pick(fitting);
    }
    seconds = 0;
  }
  /** the camera swims along and drifts toward its place, however fast the animal is. isNew: it begins there */
  function travel(goal, dt, rate, isNew) {
    place.addScaledVector(flight.velocity, dt);
    if (isNew || place.distanceTo(flight.animal.position) > LOST * rig.size) place.copy(goal);
    else place.lerp(goal, 1 - exp(-dt * rate));
    camera.position.copy(rig.outside(place));
  }

  /** keeps a waking world in the picture */
  function showWaking(dt, { waking }, isNew) {
    const { size } = rig;
    const p = flight.animal.position;
    rig.follow(1.6, dt);
    a.subVectors(p, waking.position).normalize();
    c.crossVectors(a, UP).normalize();
    b.copy(p)
      .addScaledVector(a, 30 * size)
      .addScaledVector(c, sin(now() * 0.11) * 22 * size)
      .addScaledVector(UP, 9 * size);
    travel(b, dt, 1.5, isNew);
    camera.up.copy(flight.up);
    camera.lookAt(b.copy(p).addScaledVector(a.subVectors(waking.position, p).normalize(), 7 * size));
    camera.fov = clamp(rig.lens + 6, 56, 84);
  }
  /** two animals side by side, and room for the larger one */
  function showTwo(dt, { other }, isNew) {
    const size = sqrt(rig.size * max(rig.size, other.spec.view));
    const p = flight.animal.position;
    rig.follow(1.2, dt);
    a.addVectors(p, other.position).multiplyScalar(0.5);
    c.subVectors(other.position, p);
    const apart = c.length();
    c.addScaledVector(forward, -c.dot(forward)).normalize();
    // they look as good from the other side, so it stays where it is when they change places
    if (isNew) across.copy(c);
    else if (c.dot(across) < 0) c.negate();
    across.lerp(c, 1 - exp(-dt * TURNS));
    across.addScaledVector(forward, -across.dot(forward)).normalize();
    b.copy(a)
      .addScaledVector(across, -(16 * size + apart * 0.8))
      .addScaledVector(forward, 10 * size)
      .addScaledVector(above, 5 * size);
    travel(b, dt, 1.3, isNew);
    camera.up.copy(above);
    camera.lookAt(a);
    camera.fov = clamp(rig.lens - 6, 40, 70);
  }
  function showShot(dt, how) {
    const { size } = rig;
    const { place: at, look, lens } = shot;
    if (!at) {
      chase(dt, how);
      return void place.copy(camera.position);
    }
    rig.follow(1.5, dt);
    const drift = seconds * 0.35;
    const wide = screen.tall ? 1.35 : 1;
    const [right, up] = [at[0] * wide + sin(drift * 0.4) * 2.5, at[1] * wide + sin(drift * 0.31) * 1.5];
    rig.spot(a, right * size, up * size, (at[2] - drift * 0.6) * size);
    rig.outside(a);
    rig.tremble(a);
    camera.position.copy(a);
    place.copy(a);
    rig.spot(b, look[0] * size, look[1] * size, look[2] * size);
    camera.up.copy(above);
    camera.lookAt(b);
    camera.fov = screen.tall ? min(80, lens * 1.35) : lens;
  }
  /** glides from the last shot to this one */
  function mix(dt) {
    if (cut.mix >= 1) return;
    const before = ease(cut.mix);
    cut.mix = min(1, cut.mix + dt / CUT);
    const t = ease(cut.mix);
    a.copy(camera.position).sub(rig.moved);
    camera.position.copy(flight.animal.position).add(cut.from).lerp(a, t);
    rig.outside(camera.position);
    rig.turnOn(cut.turn, before, t);
    camera.fov = lerp(cut.lens, camera.fov, t);
  }
  return {
    /** from the view of the player on */
    restart() {
      shot = SHOTS[0];
      seconds = 0;
      view = null;
      cut.mix = 1;
    },
    /** how: { scene, waking, other, isGliding }, see play/camera.js. isGliding: it still comes from another view */
    shoot(dt, how) {
      const { scene, waking, other, isGliding } = how;
      const p = flight.animal.position;
      seconds += dt;
      const isOver = seconds > (shot.seconds ?? LONG) || (seconds > SHORT && !shot.scenes.includes(scene));
      if (isOver && !isGliding && cut.mix >= 1) nextShot(scene);
      const isWaking = waking && world.altitude(p, waking) < waking.radius * 1.3;
      const areTwo = other && other.position.distanceTo(p) < 90 * sqrt(rig.size * max(rig.size, other.spec.view));
      const next = isWaking ? showWaking : areTwo ? showTwo : showShot;
      const isNew = next !== view;
      if (isNew && view) beginCut();
      view = next;
      view(dt, how, isNew);
      mix(dt);
      keepPicture();
    },
  };
}
