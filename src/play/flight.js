// How an animal moves: it always swims forward, the stick turns it. Speed grows with the free space around it,
// near a world down is toward the ground, and worlds, rocks, gates, clouds and currents act on it.
import { Euler, Matrix4, Quaternion } from 'three';
import { EDGE, FLIGHT } from '../config.js';
import { abs, atan2, clamp, damp, exp, max, min, PI, round, smoothstep, UP, v3 } from '../core/math.js';

const turn = new Quaternion();
const goal = new Quaternion();
const angles = new Euler(0, 0, 0, 'YXZ');
const basis = new Matrix4();
const FORWARD = v3(0, 0, 1);
const a = v3();
const b = v3();
const c = v3();

/** the rotation that looks along a direction */
export function facing(out, direction, up) {
  const x = v3().crossVectors(up, direction);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  return out.setFromRotationMatrix(basis.makeBasis(x, v3().crossVectors(direction, x), direction));
}

/**
 * on: { bump(rock, direction), gate(gate, chain), dive(), breach(distance), touchGround(), warp(), edge() }
 */
export function createFlight({ world, phenomena, gates, rocks, krill, on }) {
  let chain = 0;
  let chainLeft = 0;
  let under = false; // inside a cloud
  let underFor = 0;
  let leap = null; // since when and where it left the cloud
  let edgeWarned = 0;

  const flight = {
    animal: null,
    speed: 30,
    want: 42,
    boost: 0, // 1 doubles the speed, fades by itself
    yaw: 0, // nose to the left, radians a second
    lift: 0, // nose up
    fast: 0, // 0..1
    effort: 0,
    room: 400,
    near: null, // the closest world
    altitude: Infinity,
    level: 0, // 0 in open space, 1 close to the ground, where up means away from it
    up: UP.clone(),
    velocity: v3(),
    cloud: 0, // how thick the gas around it is, 0..1
    outside: false,
    /** how fast it is close to things, 1 is a humpback. Small animals swim slower and are still the quicker ones for their size */
    brisk: 1,

    take(animal) {
      if (flight.animal) {
        animal.position.copy(flight.animal.position);
        animal.heading.copy(flight.animal.heading);
      }
      flight.animal = animal;
      flight.brisk = animal.spec.view ** 0.7;
      animal.axes();
    },
    put(position, lookAt) {
      const { animal } = flight;
      animal.position.copy(position);
      facing(animal.heading, a.subVectors(lookAt, position).normalize(), UP);
      animal.axes();
      Object.assign(flight, { speed: 30 * flight.brisk, boost: 0, yaw: 0, lift: 0 });
      flight.look();
    },
    look() {
      const p = flight.animal.position;
      flight.near = world.nearest(p);
      flight.altitude = flight.near ? world.altitude(p, flight.near) : Infinity;
      flight.room = max(0, min(world.room(p), phenomena?.room?.(p) ?? Infinity, flight.toFood(p)));
      const { near } = flight;
      flight.level = near && near.kind !== 'star' ? 1 - smoothstep(near.radius * 0.3, near.radius * 1.15, flight.altitude) : 0;
      if (near) {
        a.subVectors(p, near.position).normalize();
        flight.up.copy(UP).lerp(a, flight.level);
        if (flight.up.lengthSq() < 0.02) flight.up.copy(a);
        flight.up.normalize();
      } else flight.up.copy(UP);
    },
    /** food ahead slows it down, so that nobody shoots past it */
    toFood(p) {
      const swarm = krill?.nearest(p, FLIGHT.smell);
      if (!swarm) return Infinity;
      const far = a.subVectors(swarm.center, p).length();
      return a.dot(flight.animal.forward) > far * 0.8 ? 120 * flight.brisk + far : Infinity;
    },
    /** the stick position that turns it toward a direction in space */
    toward(direction) {
      b.copy(direction).applyQuaternion(turn.copy(flight.animal.heading).invert());
      const k = b.z < 0 ? 9 : 2.8;
      const x = -b.x * k;
      const y = b.y * k;
      const l = Math.hypot(x, y);
      if (l < 1e-4 && b.z < 0) return { x: 1, y: 0 };
      return l > 1 ? { x: x / l, y: y / l } : { x, y };
    },
    get onBack() {
      return round(flight.animal.turnedGoal / PI) % 2 !== 0;
    },

    step(dt, stick) {
      const { animal } = flight;
      const { spec } = animal;
      const p = animal.position;
      const before = c.copy(p).clone();
      flight.look();
      const { near } = flight;

      // the end of the sky turns you round
      let { x, y } = stick;
      flight.outside = p.length() > EDGE;
      if (flight.outside) {
        ({ x, y } = flight.toward(a.copy(p).multiplyScalar(-1).normalize()));
        if (edgeWarned <= 0) on.edge();
        edgeWarned = 8;
      } else edgeWarned -= dt;

      // speed
      const swim = spec.swim;
      const slow = (FLIGHT.slow * flight.brisk + FLIGHT.openSlow * flight.room) * swim.speed;
      const full = (FLIGHT.fast * flight.brisk + FLIGHT.openFast * flight.room) * swim.speed;
      flight.boost *= exp(-dt * 0.42);
      flight.want = (stick.fast ? full : slow) * (1 + flight.boost) * (stick.rest ? 0.07 : 1);
      if (stick.pace) flight.want = min(stick.pace, full); // side by side with somebody
      flight.speed = damp(flight.speed, flight.want, flight.want < flight.speed ? 2.4 : stick.fast || flight.boost > 0.3 ? 1.9 : 1.1, dt);
      flight.fast = clamp((flight.speed / (1 + flight.boost * 0.3) - slow) / max(1, full - slow));
      flight.effort = clamp((flight.want - flight.speed) / max(50 * flight.brisk, flight.want * 0.45), -1, 1);

      // turning
      const rate = (stick.fast ? FLIGHT.turnFast : FLIGHT.turn) * swim.turn;
      flight.yaw = damp(flight.yaw, -x * rate, 3.4, dt);
      flight.lift = damp(flight.lift, y * rate * 0.95, 3.4, dt);
      animal.heading.multiply(turn.setFromEuler(angles.set(-flight.lift * dt, flight.yaw * dt, 0))).normalize();
      animal.axes();
      // roll slowly back to level, unless it is in the middle of a loop
      a.set(1, 0, 0).applyQuaternion(animal.heading);
      const tilt = atan2(-a.dot(flight.up), animal.up.dot(flight.up));
      const climb = animal.forward.dot(flight.up);
      const calm = (1 - climb * climb) * (1 - 0.92 * min(1, abs(y) * 1.1));
      animal.heading.multiply(turn.setFromAxisAngle(FORWARD, tilt * min(1, dt * 1.5 * calm))).normalize();
      animal.axes();

      // forward, and with the currents
      flight.velocity.copy(animal.forward).multiplyScalar(flight.speed);
      phenomena?.current(p, a.set(0, 0, 0));
      if (a.lengthSq() > 0) flight.velocity.add(a);
      p.addScaledVector(flight.velocity, dt);

      // over the ground straight on means round the world, so the nose follows the curve
      if (near && flight.level > 0) {
        a.subVectors(before, near.position).normalize();
        b.subVectors(p, near.position).normalize();
        turn.setFromUnitVectors(a, b);
        animal.heading.premultiply(goal.identity().slerp(turn, flight.level)).normalize();
        animal.axes();
      }

      flight.touchWorlds(dt);
      flight.touchRocks();
      flight.passGates(before, dt);
      flight.passClouds(dt);
      const portal = phenomena?.portal?.(p, animal.forward);
      if (portal) {
        p.copy(portal.position);
        facing(animal.heading, portal.direction, UP);
        animal.axes();
        flight.boost = max(flight.boost, 0.8);
        on.warp(before);
      }
    },

    /** worlds are solid, it slides along them */
    touchWorlds(dt) {
      const { animal, near } = flight;
      if (!near) return;
      const p = animal.position;
      const lowest =
        near.kind === 'star'
          ? near.radius * 0.07
          : max(near.radius * FLIGHT.minAltitude * clamp(flight.brisk, 0.5, 1), animal.girth * 1.6 + 2.5 * animal.spec.view);
      const soft = lowest * 0.7 + 10 * flight.brisk;
      const altitude = world.altitude(p, near);
      if (altitude > lowest + soft) return;
      const hard = altitude < lowest;
      a.subVectors(p, near.position).normalize();
      if (hard) p.addScaledVector(a, lowest - altitude);
      const down = animal.forward.dot(a);
      if (down < 0.05) {
        b.copy(animal.forward)
          .addScaledVector(a, 0.1 - down)
          .normalize();
        animal.heading.slerp(facing(goal, b, animal.up), min(1, dt * (hard ? 7 : 2.4)));
        animal.axes();
        if (hard) {
          flight.speed *= 1 - dt * 0.7;
          if (down < -0.35) on.touchGround();
        }
      }
    },

    touchRocks() {
      const { animal } = flight;
      const rock = rocks?.touch(animal.position, animal.girth * 1.1);
      if (!rock) return;
      a.subVectors(rock.position, animal.position).normalize();
      rocks.push(rock, a, (min(flight.speed, 220) * 1.5) / (1 + rock.radius * 0.12) + 8);
      rock.position.copy(animal.position).addScaledVector(a, rock.radius * 1.1 + animal.girth * 1.15);
      flight.speed *= 1 - min(0.3, rock.radius * 0.026);
      on.bump(rock, a);
    },

    passGates(before, dt) {
      chainLeft -= dt;
      const gate = gates?.cross(before, flight.animal.position);
      if (!gate) return;
      chain = chainLeft > 0 ? chain + 1 : 1;
      chainLeft = 9;
      flight.boost = min(3, flight.boost + FLIGHT.gateBoost * (1 + 0.12 * min(5, chain - 1)));
      on.gate(gate, chain);
    },

    /** into a cloud, and out again on the far side */
    passClouds(dt) {
      const p = flight.animal.position;
      flight.cloud = damp(flight.cloud, world.gasAt(p), 7, dt);
      if (!under && flight.cloud > 0.22) {
        under = true;
        underFor = 0;
        leap = null;
        on.dive();
      } else if (under) {
        underFor += dt;
        if (flight.cloud < 0.08) {
          under = false;
          if (underFor > 0.9) {
            leap = { from: p.clone(), seconds: 0 };
            flight.boost = min(3, flight.boost + 0.9);
          }
        }
      }
      if (leap && (leap.seconds += dt) > 0.01 && !leap.told) {
        leap.told = true;
        on.breach();
      }
    },
    get under() {
      return under;
    },
  };
  return flight;
}
