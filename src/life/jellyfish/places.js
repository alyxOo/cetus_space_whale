// Where drifters live: whoever is far out of sight turns up again near the next cloud, landmark or world, but never before your eyes.
import { UP, v3 } from '../../core/math.js';
import { gatheringPlace } from '../shoals.js';

/** units. Nothing turns up closer to you than this */
export const SIGHT = 1300;
const FAR = 2500; // and nothing farther away
const REACH = 2600; // so far they look for a place

/** Which way is up for whoever lives at `position`: away from the ground if its home is a world, and simply up everywhere else */
export const upAt = (position, home, out) => (home.body ? out.copy(position).sub(home.position).normalize() : out.copy(UP));

/** Returns settle(position, eye, height), which looks for a new place and gives back the cloud or world it belongs to, or null */
export function createSettler(world, places, random) {
  const p = v3();
  const q = v3();
  /** height: how far above the ground of a world, from and to */
  return (position, eye, [low, high]) => {
    const place = gatheringPlace(world, places, eye, REACH);
    if (!place) return null;
    for (let i = 0; i < 10; i++) {
      if (place.body) {
        p.copy(eye).sub(place.position).normalize().add(random.ball(q).multiplyScalar(1.5)).normalize();
        const height = random.span(low, high) + (place.body.ground?.(q.copy(p).add(place.position)) ?? 0);
        p.multiplyScalar(place.radius + height).add(place.position);
      } else random.ball(p).multiplyScalar(place.radius).add(place.position);
      const d = p.distanceTo(eye);
      if (d < SIGHT || d > FAR) continue;
      position.copy(p);
      return place;
    }
    return null;
  };
}
