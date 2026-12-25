// Answers where the ground, the gas and the free space around a place are. Whoever swims asks this many times in every frame.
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
  /** units between p and the ground of a world. ground: which reading of it, see record.js */
  const heightOver = (p, body, ground) => {
    const distance = p.distanceTo(body.position);
    return distance - body.radius - (distance < body.radius * HILLS ? ground(p) : 0);
  };
  /** for whoever asks for one place only. Beside a steep wall it is counted from the top of the wall, so that nobody swims into it */
  const altitude = (p, body) => heightOver(p, body, body.ground);
  return {
    altitude,
    /** just as you see it, for whoever swims so low that it touches the ground, and only around the eye. Elsewhere it is altitude() */
    exactAltitude: (p, body) => heightOver(p, body, body.exactGround),
    /** units between p and what stops a body there, just as you see it. Below 0 it is inside */
    exactRoom: (p, body) => heightOver(p, body, body.exactGround),
    /** the world whose ground is closest */
    nearest(p) {
      let best = bodies[0];
      let low = Infinity;
      for (const body of bodies) {
        const height = p.distanceTo(body.position) - body.radius;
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
