// The way of a stream of fish: a rope of thirteen nodes that runs through its middle and bends. px, py, pz: where each node lies, seen from the
// middle of the school, dx, dy, dz: where the stream points there, thick: how thick it is. Node 0 is its tail end, LAST its front.
import { abs, clamp, exp, max, pow, sin, sqrt, v3 } from '../../core/math.js';

const NODES = 13;
export const LAST = NODES - 1;
export const MIDDLE = LAST / 2;
const way = v3();
const next = v3();

/** the nodes of a school, for createSchool() */
export function createStream() {
  const nodes = () => new Float32Array(NODES);
  return { px: nodes(), py: nodes(), pz: nodes(), dx: nodes(), dy: nodes(), dz: nodes(), thick: nodes() };
}

/** a straight stream along the heading */
export function straighten(school) {
  const { heading, long, aim, px, py, pz, dx, dy, dz, thick } = school;
  aim.copy(heading);
  school.facing = 1;
  for (let j = 0; j < NODES; j++) {
    const s = (j / MIDDLE - 1) * long;
    [px[j], py[j], pz[j]] = [heading.x * s, heading.y * s, heading.z * s];
    [dx[j], dy[j], dz[j]] = [heading.x, heading.y, heading.z];
    thick[j] = 1;
  }
}

/**
 * Each part of the stream turns the way the part before it did, a little later. The turn runs back faster than they swim, and in a sharp turn much
 * faster, or the front would come back right through the others
 */
export function passTurnBack(school, dt) {
  const { spec, aim, heading, long, ball, dx, dy, dz } = school;
  const sharp = 1 + 5 * clamp(0.75 - aim.dot(heading));
  const follow = 1 - exp((-dt * LAST) / max(0.12, ((2 * long) / (spec.speed * 1.5 * sharp)) * (1 - ball)));
  dx[LAST] = aim.x;
  dy[LAST] = aim.y;
  dz[LAST] = aim.z;
  for (let j = LAST; j-- > 0;) {
    way.set(dx[j], dy[j], dz[j]);
    way.lerp(next.set(dx[j + 1], dy[j + 1], dz[j + 1]), follow).normalize();
    [dx[j], dy[j], dz[j]] = [way.x, way.y, way.z];
  }
  heading.set(dx[MIDDLE], dy[MIDDLE], dz[MIDDLE]);
}

/** Every part swims where it points, like a rope that keeps its length. Slowly they line up behind each other again */
export function pullAlong(school, dt) {
  const { heading, pace, long, px, py, pz, dx, dy, dz } = school;
  const line = 1 - exp(-dt * 0.14);
  const apart = (2 * long) / LAST;
  for (const on of [1, -1])
    for (let j = MIDDLE + on; j >= 0 && j <= LAST; j += on) {
      const k = j - on;
      way.set(px[j] - px[k], py[j] - py[k], pz[j] - pz[k]);
      way.addScaledVector(next.set(dx[j] - heading.x, dy[j] - heading.y, dz[j] - heading.z), pace * dt);
      way.lerp(next.set(dx[j] + dx[k], dy[j] + dy[k], dz[j] + dz[k]).multiplyScalar(0.5 * apart * on), line).setLength(apart);
      [px[j], py[j], pz[j]] = [px[k] + way.x, py[k] + way.y, pz[k] + way.z];
    }
  turnRound(school);
  swell(school);
}
/** after a sharp turn the tail end swims in front, so from now on it is the front */
function turnRound(school) {
  const { heading, long, node, px, py, pz, dx, dy, dz } = school;
  school.facing = ((px[LAST] - px[0]) * heading.x + (py[LAST] - py[0]) * heading.y + (pz[LAST] - pz[0]) * heading.z) / (2 * long);
  if (school.facing >= -0.3) return;
  for (const column of [px, py, pz, dx, dy, dz]) column.reverse();
  for (let i = 0; i < node.length; i++) node[i] = LAST - node[i];
  school.facing *= -1;
}
/** thin at both ends, and never the same twice in between */
function swell({ clock, thick }) {
  for (let j = 0; j < NODES; j++)
    thick[j] =
      max(0.3, sqrt(1 - pow(abs(j / MIDDLE - 1), 2.4))) * (1 + 0.16 * sin(j * 1.1 - clock * 0.5) + 0.12 * sin(j * 0.63 + clock * 0.23));
}
