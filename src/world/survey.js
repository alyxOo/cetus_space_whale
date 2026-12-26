// Answers where the ground, the water, the gas and the free space around a place are. Whoever swims asks this many times in every frame.
import { abs, max, min, v3 } from '../core/math.js';
import { SPREAD } from '../data/scale.js';
import { gasAt } from '../render/gas.js';

const OPEN = 60000; // units of free space where there is nothing at all
const HILLS = 1.5; // radii from the middle of a world. Farther out nobody asks for its hills
const BESIDE_RING = 260; // units of free space right in a ring, and
const IN_CLOUD = 650 * SPREAD; // in a cloud: they slow you down, but they do not stop you

/** bodies: the worlds as bodies/record.js describes them, clouds: those of the voyage */
export function createSurvey(bodies, clouds) {
  const from = v3();
  const heightOf = (p, body) => p.distanceTo(body.position) - body.radius;
  /** units between p and the ground of a world. ground: which reading of it, see record.js */
  const heightOver = (p, body, ground) => {
    const height = heightOf(p, body);
    return height - (height < body.radius * (HILLS - 1) ? ground(p) : 0);
  };
  /** for whoever asks for one place only. Beside a steep wall it is counted from the top of the wall, so that nobody swims into it */
  const altitude = (p, body) => heightOver(p, body, body.ground);

  /**
   * Is p in something that lets you in, or right above it? A world that sleeps is hard, and a shell of ice lets you in only where it is broken. Whoever is lower
   * than the middle of the shell has come from below, and in the wall of a hole the way back into the hole is shorter than the one up
   */
  function isLetIn(p, body, ground) {
    const { deep, wake, ice, roof } = body;
    if (!deep || wake < 1) return false;
    const height = heightOf(p, body);
    if (height > body.radius * (HILLS - 1)) return false;
    if (!ice) return true;
    const top = ground(p);
    return height < (top + roof) / 2 || ice.openAt(from.subVectors(p, body.position)) > min(0, height - top);
  }
  /** units between p and what stops a body below it. floor and ground: which reading of them */
  const roomOver = (p, body, floor, ground) => (isLetIn(p, body, ground) ? heightOf(p, body) - floor(p) : heightOver(p, body, ground));

  return {
    altitude,
    /** just as you see it, for whoever swims so low that it touches the ground, and only around the eye. Elsewhere it is altitude() */
    exactAltitude: (p, body) => heightOver(p, body, body.exactGround),
    /**
     * Units between p and what stops a body below it, just as you see it. Below 0 it is inside. The same as exactAltitude(), but in an open sea, in the clouds
     * of a giant and under broken ice it is counted from the floor
     */
    exactRoom: (p, body) => roomOver(p, body, body.exactFloor, body.exactGround),
    /** the same for whoever asks for one place only, as altitude() */
    clearance: (p, body) => roomOver(p, body, body.floor, body.ground),
    /** units between p and the ice above it. Below 0 it is inside. Everywhere else, and under a hole, there is nothing above you */
    headroom(p, body) {
      if (!body.ice || !isLetIn(p, body, body.exactGround) || body.isOpen(p)) return Infinity;
      return body.ceiling(p) - heightOf(p, body);
    },
    /**
     * How deep p is in what one can dive into, an open sea, the clouds of a giant or the sea under a shell of ice, in units below the surface. Below 0 it is
     * so far above it, and where nobody gets in it is -Infinity
     */
    sunk(p, body) {
      if (!isLetIn(p, body, body.exactGround)) return -Infinity;
      return (body.ice ? body.ice.levelAt(from.subVectors(p, body.position)) : body.level) - heightOf(p, body);
    },
    /** the world whose ground is closest */
    nearest(p) {
      let best = bodies[0];
      let low = Infinity;
      for (const body of bodies) {
        const height = heightOf(p, body);
        if (height < low) [low, best] = [height, body];
      }
      return best;
    },
    /** free space around p. It shrinks toward worlds, rings and clouds, so that you slow down where there is something to see */
    room(p) {
      let room = OPEN;
      for (const body of bodies) {
        room = min(room, altitude(p, body));
        const { position, ring } = body;
        const distance = ring ? p.distanceTo(position) : Infinity;
        if (!ring || distance >= ring.outer * 1.6) continue;
        const above = abs(from.copy(p).sub(position).dot(ring.axis));
        room = min(room, BESIDE_RING + max(above, distance - ring.outer, ring.inner - distance));
      }
      for (const { position, radius } of clouds) room = min(room, IN_CLOUD + max(0, p.distanceTo(position) - radius * 0.55));
      return max(room, 0);
    },
    /** how thick the gas is at p, 0..1 */
    gasAt: (p) => gasAt(clouds, p),
  };
}
