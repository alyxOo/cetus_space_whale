// Where the picture is taken from. You steer from behind and over one shoulder. While the animal swims by itself a film crew takes over.
import { Quaternion } from 'three';
import { CAMERA } from '../config.js';
import { SPREAD } from '../data/scale.js';
import { now } from '../core/clock.js';
import { abs, atan2, clamp, cos, damp, ease, exp, lerp, max, min, PI, sin, smoothstep, sqrt, tan, UP, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { prefs } from '../core/store.js';
import { view as screen } from '../render/quality.js';
import { camera } from '../render/stage.js';

const a = v3();
const b = v3();
const c = v3();
const q = new Quaternion();

/**
 * The shots of the film. place: right, up and forward of the animal, look: the point it looks at, both for a humpback. lens: angle of the view.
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

export function createCamera({ world, flight }) {
  const heading = new Quaternion(); // the view turns after the animal, a little late
  const forward = v3(0, 0, 1);
  const above = v3(0, 1, 0);
  const right = v3(-1, 0, 0);
  const shoulder = { now: 1, goal: 1, seconds: 0 };
  const film = { shot: SHOTS[0], last: null, seconds: 0, mix: 1, at: v3(), from: v3(), fromTurn: new Quaternion(), fromLens: 50 };
  const cut = { mix: 1, seconds: 2.8, from: v3(), turn: new Quaternion(), lens: 60 };
  let shake = 0;
  let moment = 0; // seconds in the finale

  const lens = () => {
    const aspect = screen.width / screen.height;
    const wide = (2 * Math.atan(tan(((aspect > 1 ? 66 : 47) * PI) / 360) / aspect) * 180) / PI;
    return clamp(aspect > 1.25 ? 56 : wide, 48, 82);
  };
  const size = () => flight.animal.spec.view;

  /** never inside a world */
  function outside(p) {
    const body = world.nearest(p);
    if (!body) return p;
    const least = body.kind === 'star' ? body.radius * 0.06 : max(1.4, 7 * size());
    const height = world.altitude(p, body);
    if (height < least) p.addScaledVector(b.subVectors(p, body.position).normalize(), least - height);
    return p;
  }
  function follow(rate, dt) {
    heading.slerp(flight.animal.heading, 1 - exp(-dt * rate));
    forward.set(0, 0, 1).applyQuaternion(heading);
    above.set(0, 1, 0).applyQuaternion(heading);
    right.set(-1, 0, 0).applyQuaternion(heading);
  }
  const spot = (out, x, y, z) =>
    out.copy(flight.animal.position).addScaledVector(right, x).addScaledVector(above, y).addScaledVector(forward, z);

  function chase(dt, { singing, touch }) {
    follow(3.3, dt);
    const s = size();
    const rush = clamp(flight.fast * 0.6 + flight.boost * 0.45);
    // over one shoulder, so that you see the flank. It changes sides when you turn, so that the free part of the picture is where you go
    shoulder.seconds += dt;
    if (abs(flight.yaw) > 0.3) {
      shoulder.goal = flight.yaw < 0 ? 1 : -1;
      shoulder.seconds = 0;
    } else if (shoulder.seconds > 18) {
      shoulder.goal = -shoulder.goal;
      shoulder.seconds = 0;
    }
    if (prefs.calm || touch) shoulder.goal = 1;
    shoulder.now = damp(shoulder.now, shoulder.goal, 0.75, dt);
    const angle = lens();
    const back = ((screen.tall ? CAMERA.backTall : CAMERA.back) + rush * (prefs.calm ? 2 : 6) + (singing ? 3 : 0)) * s;
    const wide = (tan((angle * PI) / 360) * screen.width) / screen.height;
    spot(a, shoulder.now * back * wide * CAMERA.side, CAMERA.height * s + back * 0.14, -back);
    outside(a);
    b.copy(a)
      .addScaledVector(forward, 60)
      .addScaledVector(above, -60 * CAMERA.tilt);
    tremble(a);
    camera.position.copy(a);
    camera.up.copy(above).applyAxisAngle(forward, prefs.calm ? 0 : flight.yaw * -0.08);
    camera.lookAt(b);
    camera.fov = angle + (prefs.calm ? 0 : rush * 13);
    // where straight ahead lies in the picture, so that the pointer steers relative to it
    a.copy(forward)
      .applyQuaternion(q.copy(camera.quaternion).invert())
      .divideScalar(-2 * a.z * tan((camera.fov * PI) / 360) || 1);
    view.ahead.x = 0.5 + (a.x * screen.height) / screen.width;
    view.ahead.y = 0.5 - a.y;
  }
  function tremble(p) {
    if (shake < 0.01) return;
    const t = now();
    p.add(c.set(sin(t * 61), sin(t * 53 + 1), sin(t * 47 + 2)).multiplyScalar(shake * 0.5 * size()));
  }

  /** the camera swims along and drifts toward its place, however fast the animal is */
  function travel(place, dt, rate) {
    if (film.at.distanceTo(flight.animal.position) > 260 * size()) film.at.copy(place);
    film.at.addScaledVector(flight.velocity, dt).lerp(place, 1 - exp(-dt * rate));
  }

  /** scene: what the autopilot is doing. waking: the world that wakes up. other: an animal beside */
  function shoot(dt, how) {
    const { scene, waking, other } = how;
    film.seconds += dt;
    const isOver = film.seconds > (film.shot.seconds ?? 10) || (film.seconds > 4.5 && !film.shot.scenes.includes(scene));
    if (isOver && cut.mix >= 1 && film.mix >= 1) {
      const fitting = SHOTS.filter((shot) => shot !== film.shot && shot !== film.last && shot.scenes.includes(scene));
      if (fitting.length) {
        film.from.copy(camera.position).sub(flight.animal.position);
        film.fromTurn.copy(camera.quaternion);
        film.fromLens = camera.fov;
        film.mix = 0;
        film.last = film.shot;
        film.shot = chance.pick(fitting);
      }
      film.seconds = 0;
    }
    const { place, look, lens: angle } = film.shot;
    const s = size();
    const p = flight.animal.position;
    if (waking && world.altitude(p, waking) < waking.radius * 1.3) {
      // keep the waking world in the picture
      follow(1.6, dt);
      a.subVectors(p, waking.position).normalize();
      c.crossVectors(a, UP).normalize();
      b.copy(p)
        .addScaledVector(a, 30 * s)
        .addScaledVector(c, sin(now() * 0.11) * 22 * s)
        .addScaledVector(UP, 9 * s);
      travel(b, dt, 1.5);
      outside(film.at);
      camera.position.copy(film.at);
      camera.up.copy(flight.up);
      camera.lookAt(b.copy(p).addScaledVector(a.subVectors(waking.position, p).normalize(), 7 * s));
      camera.fov = clamp(lens() + 6, 56, 84);
    } else if (other && other.position.distanceTo(p) < 90 * sqrt(s * max(s, other.spec.view))) {
      // two animals side by side, and room for the larger one
      const s = sqrt(size() * max(size(), other.spec.view));
      follow(1.2, dt);
      a.addVectors(p, other.position).multiplyScalar(0.5);
      c.subVectors(other.position, p);
      const apart = c.length();
      c.addScaledVector(forward, -c.dot(forward)).normalize();
      b.copy(a)
        .addScaledVector(c, -(16 * s + apart * 0.8))
        .addScaledVector(forward, 10 * s)
        .addScaledVector(above, 5 * s);
      travel(b, dt, 1.3);
      outside(film.at);
      camera.position.copy(film.at);
      camera.up.copy(above);
      camera.lookAt(a);
      camera.fov = clamp(lens() - 6, 40, 70);
    } else if (!place) {
      chase(dt, how);
      film.at.copy(camera.position);
    } else {
      follow(1.5, dt);
      const drift = film.seconds * 0.35;
      const wide = screen.tall ? 1.35 : 1;
      spot(
        a,
        (place[0] * wide + sin(drift * 0.4) * 2.5) * s,
        (place[1] * wide + sin(drift * 0.31) * 1.5) * s,
        (place[2] - drift * 0.6) * s,
      );
      outside(a);
      tremble(a);
      camera.position.copy(a);
      film.at.copy(a);
      spot(b, look[0] * s, look[1] * s, look[2] * s);
      camera.up.copy(above);
      camera.lookAt(b);
      camera.fov = screen.tall ? min(80, angle * 1.35) : angle;
    }
    if (film.mix < 1) {
      film.mix = min(1, film.mix + dt / 2.4);
      const t = ease(film.mix);
      a.copy(camera.position);
      q.copy(camera.quaternion);
      camera.position.copy(p).add(film.from).lerp(a, t);
      outside(camera.position);
      camera.quaternion.slerpQuaternions(film.fromTurn, q, t);
      camera.fov = lerp(film.fromLens, camera.fov, t);
    }
  }

  /** the animal before the sun, the camera swaying beside it */
  function title() {
    const t = now();
    const s = size();
    const sun = c.subVectors(world.sun.position, flight.animal.position).setY(0).normalize().clone();
    const side = v3().crossVectors(sun, UP);
    const sway = 0.1 + sin(t * 0.13) * 0.12;
    const back = (screen.tall ? 39 : 24) * s;
    a.copy(flight.animal.position)
      .addScaledVector(sun, -back * cos(sway))
      .addScaledVector(side, back * sin(sway) + (screen.tall ? 0 : 0.5 * s));
    a.y -= ((screen.tall ? 1.6 : 3.1) + sin(t * 0.17) * 0.7) * s;
    b.copy(a)
      .addScaledVector(sun, 40)
      .addScaledVector(side, screen.tall ? -40 * sin(sway) * 0.94 : 1);
    b.y += screen.tall ? 2.6 : 6.2;
    camera.position.copy(a);
    camera.up.copy(UP);
    camera.lookAt(b);
    camera.fov = screen.tall ? 62 : 50;
  }

  /** the whole constellation from above, or a slow turn round the animal */
  function finale(dt) {
    moment += dt;
    if (world.voyage.id === 'cetus') {
      const aspect = screen.width / screen.height;
      const side = screen.height < 480 && screen.width > 560;
      const height = side ? max(66800 / 0.86, 95900 / aspect / 0.44) * SPREAD : max(66800 / 0.55, 95900 / aspect / 0.95) * SPREAD;
      const x = 3400 * SPREAD + (side ? height * aspect * 0.265 : 0);
      const z = 3700 * SPREAD + (side ? 0 : height * 0.185);
      camera.up.set(0, 0, -1);
      camera.position.set(x, (height * 0.5) / tan((27 * PI) / 180), z + 1);
      camera.lookAt(x, 0, z);
      camera.fov = 54;
    } else {
      const s = size();
      const t = now() * 0.12;
      camera.position.copy(flight.animal.position).add(a.set(cos(t) * 40 * s, (9 + sin(t * 0.7) * 5) * s, sin(t) * 40 * s));
      outside(camera.position);
      camera.up.copy(flight.up);
      camera.lookAt(flight.animal.position);
      camera.fov = lens();
    }
    const t = smoothstep(0, 7.5, moment);
    if (t < 1) {
      a.copy(camera.position);
      q.copy(camera.quaternion);
      const angle = camera.fov;
      camera.position.lerpVectors(cut.from, a, t * t * (1.6 - 0.6 * t));
      camera.quaternion.slerpQuaternions(cut.turn, q, smoothstep(0, 6, moment));
      camera.fov = lerp(cut.lens, angle, t);
    }
  }

  const view = {
    ahead: { x: 0.5, y: 0.4 },
    eye: camera.position,
    /** the angle of one pixel in the middle of the picture, in radians */
    get pixel() {
      return (camera.fov * PI) / 180 / screen.height;
    },
    /** the direction in space that lies behind a point of the picture, x and y from 0 to 1 */
    ray(x, y, out) {
      const high = tan((camera.fov * PI) / 360);
      return out
        .set((x * 2 - 1) * high * camera.aspect, (1 - y * 2) * high, -1)
        .normalize()
        .transformDirection(camera.matrixWorld);
    },
    get finaleSeconds() {
      return moment;
    },
    shake(strength) {
      if (!prefs.calm) shake = max(shake, strength);
    },
    /** glide from the present picture to whatever comes next */
    glide(seconds = 2.8) {
      cut.from.copy(camera.position).sub(flight.animal.position);
      cut.turn.copy(camera.quaternion);
      cut.lens = camera.fov;
      cut.seconds = seconds;
      cut.mix = 0;
      Object.assign(film, { shot: SHOTS[0], seconds: 0, mix: 1 });
    },
    /** no glide: be there at once */
    jump() {
      heading.copy(flight.animal.heading);
      cut.mix = 1;
      Object.assign(film, { shot: SHOTS[0], seconds: 0, mix: 1 });
    },
    startFinale() {
      moment = 0;
      cut.from.copy(camera.position);
      cut.turn.copy(camera.quaternion);
      cut.lens = camera.fov;
    },
    /** how: { mode, auto, singing, touch, scene, waking, other } */
    update(dt, how) {
      shake *= exp(-dt * 3);
      if (how.mode === 'title') title();
      else if (how.mode === 'finale') finale(dt);
      else {
        if (how.auto) shoot(dt, how);
        else chase(dt, how);
        if (cut.mix < 1) {
          cut.mix = min(1, cut.mix + dt / cut.seconds);
          const t = ease(cut.mix);
          a.copy(camera.position);
          q.copy(camera.quaternion);
          const angle = camera.fov;
          camera.position.copy(flight.animal.position).add(cut.from).lerp(a, t);
          outside(camera.position);
          camera.quaternion.slerpQuaternions(cut.turn, q, t);
          camera.fov = lerp(cut.lens, angle, t);
        }
      }
      // nothing is cut off right before the lens, however small you are. Farther away a larger number keeps distant worlds apart from their clouds
      const away = camera.position.distanceTo(flight.animal.position);
      camera.near = clamp(away * 0.045, clamp(size(), 0.15, 1), how.mode === 'finale' ? 20 : 1);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    /** the heading of the title: along the sunlight, seen from the side */
    titleHeading(out) {
      const sun = a.subVectors(world.sun.position, flight.animal.position);
      return out.setFromAxisAngle(UP, atan2(sun.x, sun.z));
    },
  };
  return view;
}
