// Where the picture is taken from. You steer from behind and over one shoulder. While the animal swims by itself a film crew takes over.
import { Quaternion } from 'three';
import { CAMERA } from '../config.js';
import { now } from '../core/clock.js';
import { abs, atan2, clamp, cos, damp, ease, exp, floor, lerp, max, min, PI, sin, smoothstep, tan, UP, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { prefs } from '../core/store.js';
import { view as screen } from '../render/quality.js';
import { camera } from '../render/stage.js';

const a = v3();
const b = v3();
const c = v3();
const q = new Quaternion();

/** right, up, forward in humpback lengths of view, then the point to look at, then the angle of the lens. null is the view of the player */
const SHOTS = [
  null,
  [25, 2.5, 5, 0, 0, 1, 46],
  [-13, 0.6, 23, 0, -0.2, 1.5, 44],
  [9, -12, 9, 0, 1, -1, 58],
  null,
  [64, 24, -26, 0, 0, 10, 42],
  [-24, -2, -7, 0, 0, 2, 48],
  [4.6, 2.2, 6.8, 0.6, -0.2, 2.2, 50],
  [1.7, 3, -7.2, 0.1, 0.8, 10, 60],
  [-34, 5, 30, 0, 0, 0, 40],
  [6, 14, -20, 0, -2, 16, 62],
];

export function createCamera({ world, flight }) {
  const heading = new Quaternion(); // the view turns after the animal, a little late
  const forward = v3(0, 0, 1);
  const above = v3(0, 1, 0);
  const right = v3(-1, 0, 0);
  const shoulder = { now: 1, goal: 1, seconds: 0 };
  const film = { shot: 0, seconds: 0, mix: 1, at: v3(), from: v3(), fromTurn: new Quaternion(), fromLens: 50 };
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
    const least = body.kind === 'star' ? body.radius * 0.06 : 3 + 4 * size();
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

  /** waking: the world that wakes up. other: an animal beside */
  function shoot(dt, how) {
    const { waking, other } = how;
    film.seconds += dt;
    const shot = SHOTS[film.shot];
    const long = shot ? (film.shot === 8 ? 7 : 10) : 11;
    if (film.seconds > long && cut.mix >= 1) {
      film.from.copy(camera.position).sub(flight.animal.position);
      film.fromTurn.copy(camera.quaternion);
      film.fromLens = camera.fov;
      film.seconds = film.mix = 0;
      film.shot = (film.shot + 1 + floor(chance() * (SHOTS.length - 2))) % SHOTS.length;
    }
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
    } else if (other && other.position.distanceTo(p) < 90 * s) {
      // two animals side by side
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
    } else if (!shot) {
      chase(dt, how);
      film.at.copy(camera.position);
    } else {
      follow(1.5, dt);
      const drift = film.seconds * 0.35;
      const wide = screen.tall ? 1.35 : 1;
      spot(a, (shot[0] * wide + sin(drift * 0.4) * 2.5) * s, (shot[1] * wide + sin(drift * 0.31) * 1.5) * s, (shot[2] - drift * 0.6) * s);
      outside(a);
      tremble(a);
      camera.position.copy(a);
      film.at.copy(a);
      spot(b, shot[3] * s, shot[4] * s, shot[5] * s);
      camera.up.copy(above);
      camera.lookAt(b);
      camera.fov = screen.tall ? min(80, shot[6] * 1.35) : shot[6];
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
      const height = side ? max(66800 / 0.86, 95900 / aspect / 0.44) : max(66800 / 0.55, 95900 / aspect / 0.95);
      const x = 3400 + (side ? height * aspect * 0.265 : 0);
      const z = 3700 + (side ? 0 : height * 0.185);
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
      Object.assign(film, { shot: 0, seconds: 0, mix: 1 });
    },
    /** no glide: be there at once */
    jump() {
      heading.copy(flight.animal.heading);
      cut.mix = 1;
      Object.assign(film, { shot: 0, seconds: 0, mix: 1 });
    },
    startFinale() {
      moment = 0;
      cut.from.copy(camera.position);
      cut.turn.copy(camera.quaternion);
      cut.lens = camera.fov;
    },
    /** how: { mode, auto, singing, touch, waking, other } */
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
