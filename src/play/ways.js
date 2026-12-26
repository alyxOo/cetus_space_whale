// Ways through the sky, for the autopilot and for a finger that points somewhere: straight there but round the worlds in between,
// along the ground, into a swarm, through a loop of fire, beside another animal, past the rocks.
import { FLIGHT } from '../config.js';
import { abs, clamp, lerp, max, min, sqrt, v3 } from '../core/math.js';

const SLOPE = 3; // units ahead for each one up or down, on the way into a sea and out of it
const STRAIGHT = 2; // so many times the size of a loop of fire away it goes right into it

const a = v3();
const b = v3();
const c = v3();
const prey = v3();

export function createWays({ world, flight, rocks, swarms }) {
  const ways = {
    /** the stick toward a place. thing: what stands there, so that it is not in its own way */
    head(target, thing) {
      const p = flight.animal.position;
      a.subVectors(target, p);
      const far = a.length();
      a.divideScalar(far || 1);
      for (const body of world.bodies) {
        if (body === thing && far < body.radius * 3) continue;
        b.subVectors(body.position, p);
        const along = b.dot(a);
        if (along < 0 || along > far + body.radius) continue;
        c.copy(p).addScaledVector(a, along).sub(body.position);
        const miss = c.length();
        const wide = body.radius * (body.kind === 'star' ? 1.5 : 1.3);
        if (miss > wide || b.length() > body.radius * 9) continue;
        if (miss < 1) c.set(0, 1, 0);
        c.normalize().multiplyScalar(wide * 1.12);
        a.copy(body.position).add(c).sub(p).normalize();
        // from the ground it climbs first: up there it is faster than low round half the world
        const height = b.length() / body.radius - 1;
        if (height < 1) a.addScaledVector(b.normalize(), -0.9 * (1 - height)).normalize();
        break;
      }
      return flight.toward(a);
    },

    /** the stick along the ground of a world at a certain height, toward turnTo if there is one */
    along(body, height, turnTo) {
      const { animal, altitude, speed } = flight;
      // hills ahead: it rises before they are there
      c.copy(animal.position).addScaledVector(animal.forward, speed * 1.5);
      const hill = body.ground ? max(0, body.ground(c) - body.ground(animal.position)) : 0;
      b.subVectors(animal.position, body.position).normalize();
      a.copy(turnTo ? c.copy(turnTo).sub(animal.position).normalize() : animal.forward);
      a.addScaledVector(b, -a.dot(b));
      if (a.lengthSq() < 0.01) a.crossVectors(b, animal.right);
      a.normalize().addScaledVector(b, clamp((height + hill - altitude) / (body.radius * 0.2), -0.75, 0.75));
      return flight.toward(a.normalize());
    },

    /** toward something that may float close to the ground, or in a sea */
    approach(position) {
      const { animal, near, altitude, sea, brisk } = flight;
      const body = world.nearest(position);
      const far = position.distanceTo(animal.position);
      const isDeep = near === body && world.sunk(position, body) > 0;
      if (isDeep || (sea && near === body)) {
        // nothing lies in the way in there. Into the water and out of it leads a slope that it can swim, and before that it stays low over it
        const rise = world.altitude(position, body) - altitude;
        if ((isDeep && sea) || far < abs(rise) * SLOPE + 40 * brisk)
          return flight.toward(a.subVectors(position, animal.position).normalize());
      }
      const low = near === body && body.kind !== 'star' && altitude < 60 && far > altitude * 2.4;
      return low ? ways.along(body, max(40, world.altitude(position, body)), position) : ways.head(position, body);
    },

    /** Through a loop of fire: along the ground of the star, as high as the middle of its opening, and from close by right into it */
    through({ place, radius }) {
      const { animal, near } = flight;
      const left = a.subVectors(place, animal.position).length();
      const stick = left < radius * STRAIGHT ? flight.toward(a.normalize()) : ways.along(near, world.altitude(place, near), place);
      return { ...stick, fast: true };
    },

    /** Into something small, only as fast as it can still turn. At full speed it would circle round it for ever */
    paced(stick, position) {
      const { animal, brisk } = flight;
      const { turn } = animal.spec.swim;
      const rate = FLIGHT.turn * turn;
      const least = 46 * brisk * min(1, turn);
      const left = max(1, a.subVectors(position, animal.position).length());
      const ahead = a.dot(animal.forward) / left;
      const aside = ahead < 0 ? 1 : sqrt(1 - ahead * ahead);
      // inside its smallest circle: it swims on until it can come back to it
      if (left * rate < 1.9 * aside * least) return { ...stick, x: 0, y: 0, fast: false, pace: least * 1.4 };
      // the circle through a point at this distance and this angle has a radius of left / (2 sin(angle))
      const tight = (rate * left) / (2 * max(0.1, aside));
      return { ...stick, fast: left > 300, pace: max(least, min(left * 0.85, tight)) };
    },

    /** into a swarm: right through the middle, and whoever hunts one by one goes after the prey that is easiest to get */
    into(swarm) {
      const { animal, speed } = flight;
      const { feeding, swim } = animal.spec;
      const isHunting = (feeding === 'snap' || feeding === 'suction') && swarm.center.distanceTo(animal.position) < swarm.radius * 2.5;
      const aim = isHunting
        ? swarms.easiest(swarm, animal.position, animal.forward, speed / (FLIGHT.turn * swim.turn), prey)
        : swarm.center;
      return ways.paced(ways.approach(aim), aim);
    },

    /** To the side of another animal, the one that is closer, and then along with it. stick, and left: how far it still is */
    beside(other) {
      const { animal } = flight;
      const side = a.subVectors(animal.position, other.position).dot(other.right) < 0 ? -1 : 1;
      const spot = other.position
        .clone()
        .addScaledVector(other.right, side * 0.6 * (other.length + animal.length))
        .addScaledVector(other.forward, other.length * 0.7);
      const left = spot.distanceTo(animal.position);
      const { speed = 0 } = other;
      if (left > 4 * (other.length + animal.length)) {
        const stick = ways.paced(ways.approach(spot), spot);
        return { left, stick: { ...stick, pace: stick.pace + speed * 1.2 } };
      }
      const ahead = b.subVectors(spot, animal.position).dot(animal.forward);
      return { left, stick: { ...ways.approach(spot.addScaledVector(other.forward, 14 + speed)), pace: max(10, speed + ahead * 0.6) } };
    },

    /** bends the stick round the next rock that lies in the way */
    past(stick) {
      const { animal, speed } = flight;
      let hard = 0;
      for (const { position, radius } of rocks?.list ?? []) {
        if (!radius) continue;
        a.subVectors(position, animal.position);
        const along = a.dot(animal.forward);
        const reach = speed * 1.8 + radius;
        if (along < 0 || along > reach) continue;
        const wide = radius * 1.2 + animal.girth * 2.2;
        const miss = a.addScaledVector(animal.forward, -along).length();
        const urgent = (1 - miss / wide) * (1 - along / reach);
        if (urgent <= hard) continue;
        hard = urgent;
        if (miss > 0.01) c.copy(a).divideScalar(-miss);
        else c.copy(animal.up);
      }
      if (!hard) return stick;
      const share = min(1, 0.35 + hard * 2);
      return { ...stick, x: lerp(stick.x, c.dot(animal.right), share), y: lerp(stick.y, c.dot(animal.up), share) };
    },
  };
  return ways;
}
