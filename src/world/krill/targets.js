// What to swim to: the closest swarm that is worth the way, and in a swarm the prey that is easiest to get.
import { max, sqrt, v3 } from '../../core/math.js';
import { FREE } from './portions.js';

const WORTH = 0.3; // so much of a swarm has to be left

export function createTargets({ base, mood, at }, swarms) {
  const from = v3();
  return {
    /** the closest swarm that is worth the way, or null. A full one may be somewhat farther away */
    nearest(p, within = Infinity) {
      let best = null;
      let least = within;
      for (const swarm of swarms) {
        const { left, full } = swarm;
        if (left < full * WORTH) continue;
        const cost = swarm.center.distanceTo(p) * (1.4 - (0.4 * left) / full);
        if (cost < least) {
          least = cost;
          best = swarm;
        }
      }
      return best;
    },
    /**
     * The free portion of a swarm that a swimmer at p gets first: close, and right ahead. circle: radius of its tightest turn, what lies inside cannot be
     * reached. Writes the place to `out`, or the middle of the swarm if there is nothing
     */
    easiest(swarm, p, forward, circle, out) {
      let best = -1;
      let least = Infinity;
      from.subVectors(p, base);
      for (let i = swarm.first; i < swarm.end; i++) {
        if (mood[i] !== FREE) continue;
        const dx = at.x[i] - from.x;
        const dy = at.y[i] - from.y;
        const dz = at.z[i] - from.z;
        const far = sqrt(dx * dx + dy * dy + dz * dz);
        const ahead = dx * forward.x + dy * forward.y + dz * forward.z;
        const aside = sqrt(max(0, far * far - ahead * ahead));
        if (far * far < 1.8 * circle * aside) continue;
        const cost = far + 1.2 * (far - ahead);
        if (cost >= least) continue;
        least = cost;
        best = i;
      }
      return best < 0 ? out.copy(swarm.center) : out.set(at.x[best], at.y[best], at.z[best]).add(base);
    },
  };
}
