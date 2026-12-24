// Those that hold on: a remora sits on a point of the skin with the disc on its head and goes along with every move of its host. Now and then it lets go
// and swims along the skin to another place.
import { abs, max, PI, sin, smoothstep, v3 } from '../../core/math.js';
import { bendPoint } from '../motion.js';

const skin = v3();

/** a point of the skin where a remora likes to sit, or null. where: 'back', 'belly' or 'flank'. now: it moves on from here, but not far */
function findSpot({ host, random }, where, now = null) {
  const { position, normal, aI } = host.mesh.geometry.attributes;
  const L = host.spec.length;
  for (let i = 0; i < 240; i++) {
    const k = (random() * position.count) | 0;
    if (aI.getX(k) !== 0) continue; // only the body itself
    const z = position.getZ(k) / L;
    if (z < -0.14 || z > 0.24 || abs(position.getX(k)) > 0.14 * L) continue;
    const faces = where === 'back' ? normal.getY(k) : where === 'belly' ? -normal.getY(k) : abs(normal.getX(k));
    if (faces < 0.72) continue;
    const far = now ? skin.fromBufferAttribute(position, k).distanceTo(now) / L : 0.1;
    if (far >= 0.05 && far <= 0.3) return { at: v3().fromBufferAttribute(position, k), normal: v3().fromBufferAttribute(normal, k) };
  }
  return null;
}
/** does somebody else sit there, or is on its way there? */
const isTaken = ({ list }, spot, fish) =>
  list.some((o) => o !== fish && o.spot && (o.next ?? o.spot).at.distanceTo(spot.at) * o.scale < 1.1 * (o.size + fish.size) * 0.5);

/** its first place. False if there is no room for it */
export function takeHold(fish, company) {
  for (let i = 0; i < 12 && !fish.spot; i++) {
    const spot = findSpot(company, fish.where);
    if (spot && !isTaken(company, spot, fish)) fish.spot = spot;
  }
  return !!fish.spot;
}

/** one step: sets place, nose and back of the fish */
export function hold(fish, company, dt) {
  const { host, random } = company;
  const { place, nose, back } = fish;
  if (!fish.next && (fish.until -= dt) < 0) {
    fish.until = random.span(12, 45);
    const spot = findSpot(company, fish.where, fish.spot.at);
    if (spot && !isTaken(company, spot, fish)) {
      fish.next = spot;
      fish.way = 0;
    }
  }
  let lift = 0;
  skin.copy(fish.spot.at);
  back.copy(fish.spot.normal);
  if (fish.next) {
    fish.way += (dt * fish.kind.pace * fish.size) / max(0.3, fish.next.at.distanceTo(fish.spot.at) * fish.scale);
    const e = smoothstep(0, 1, fish.way);
    skin.lerp(fish.next.at, e);
    back.lerp(fish.next.normal, e).normalize();
    lift = sin(e * PI) * (0.15 * fish.size + 0.03 * host.length);
    if (fish.way >= 1) {
      fish.spot = fish.next;
      fish.next = null;
    }
  }
  // the skin bends with every stroke, and the disc stays on it
  host.mesh.localToWorld(bendPoint(host.uniforms, skin, 'body', skin.x < 0 ? -1 : 1, 1, place));
  back.applyQuaternion(host.mesh.quaternion);
  place.addScaledVector(back, 0.045 * fish.size + lift);
  // along the skin, head to the front, the disc on top of its head toward the host
  nose.set(0.12 * sin(fish.phase * 0.05), 0, 1).applyQuaternion(host.mesh.quaternion);
  nose.addScaledVector(back, -nose.dot(back)).normalize();
  back.negate();
  fish.moves = fish.next ? 1 : 0.35;
}
