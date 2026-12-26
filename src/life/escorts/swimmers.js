// Those that swim along: pilot fish before the snout, young golden trevallies at the mouth, cobias below the belly. Each has its own way beside the host,
// keeps off its neighbours, off the host and off everybody who comes by.
import { clamp, cos, exp, max, min, sin, sqrt, v3 } from '../../core/math.js';
import { NOSE, roomAt } from '../steering.js';

// half the width, height and length of a small fish with its fins, as shares of its length
const ROOM = [0.15, 0.2, 0.5];
const want = v3();

/** a place in the zone of a fish, seen from the host: to the side, up, ahead, in units */
function somewhere({ where, size }, { host, random }, out) {
  const { girth: w, depth: d, length: L } = host;
  const wide = min(w, 2.2 * d);
  if (where === 'mouth')
    return out.set(random.span(-1.3, 1.3) * wide, random.span(-1.2, 0.9) * d - 0.1, (NOSE + random.span(-0.02, 0.14)) * L + size);
  if (where === 'head')
    return out.set(random.span(-0.9, 0.9) * wide, random.span(-0.7, 0.9) * d, (NOSE + random.span(0.06, 0.2)) * L + size);
  return out.set(random.span(-1.2, 1.2) * wide, -d - random.span(0.35, 1.3) * d - 0.4 * size, random.span(-0.32, 0.14) * L);
}
/** picks the next place: the one of a few that is farthest from all others */
function choose(fish, company) {
  let most = -1;
  for (let i = 0; i < 5; i++) {
    somewhere(fish, company, want);
    let least = Infinity;
    for (const o of company.list) if (o !== fish && !o.kind.holds) least = min(least, want.distanceTo(o.goal), want.distanceTo(o.at));
    if (least <= most) continue;
    most = least;
    fish.goal.copy(want);
  }
  fish.until = company.random.span(1.2, 4.5) * (fish.kind.patience ?? 1);
}
/** a new one begins at a place of its own */
export function joinIn(fish, company) {
  choose(fish, company);
  fish.at.copy(fish.goal);
}

/** one step: sets place, nose and back of the fish */
export function swimAlong(fish, company, dt) {
  const { host, frame, outlines } = company;
  const { kind, size, at, v, place, nose } = fish;
  if ((fish.until -= dt) < 0) choose(fish, company);
  const quick = kind.pace * size * fish.tempo;
  // small fish dart and pause, a cobia glides
  want.copy(fish.goal).sub(at);
  const far = want.length();
  want.multiplyScalar(min(quick * 1.6, far * 1.8) / max(far, 1e-3));
  v.lerp(want, 1 - exp(-dt * 3.2));
  for (const other of company.list) if (other !== fish && !other.kind.holds) giveWay(fish, other, dt);
  place.copy(at).applyQuaternion(frame).add(host.position);
  // strangers come fast, so everybody gets out of their way early
  for (const outline of outlines) keepOff(fish, company, outline, outline.body === host ? 0.5 * size : 2 * size + 0.05 * outline.L, dt);
  v.clampLength(0, 7 * quick);
  at.addScaledVector(v, dt);
  place.copy(at).applyQuaternion(frame).add(host.position);
  // the nose follows its own way through the water
  const flow = clamp(host.speed * 0.12, 4 * size, 12 * size);
  nose
    .copy(v)
    .addScaledVector(want.set(0.18 * sin(fish.phase * 0.09 + fish.seed), 0.1 * cos(fish.phase * 0.07), 1), flow)
    .applyQuaternion(frame)
    .normalize();
  fish.back.set(0, 1, 0).applyQuaternion(frame);
  fish.moves = 0.7 + 0.6 * min(1.5, v.length() / quick);
}
/** two neighbours want more water between them */
function giveWay({ at, v, size }, other, dt) {
  const both = 1.15 * (size + other.size);
  const x = (at.x - other.at.x) / (ROOM[0] * both);
  const y = (at.y - other.at.y) / (ROOM[1] * both);
  const z = (at.z - other.at.z) / (ROOM[2] * both);
  const k = sqrt(x * x + y * y + z * z);
  if (k > 1.6) return;
  // aside or up and down, that is the shorter way
  want.set(x / ROOM[0], y / ROOM[1] || 0.1, z / ROOM[2]).normalize();
  v.addScaledVector(want, (1.6 - k) * size * 9 * dt);
  if (k < 1) at.addScaledVector(want, (1 - k) * ROOM[0] * both * 0.5 * (1 - exp(-dt * 9)));
}
/** keeps a fish out of an outline. Its speed gives way early, its place only when it is nearly too late. need: the free water it wants */
function keepOff({ place, at, v, size }, { undo }, outline, need, dt) {
  const r = roomAt(outline, place.x, place.y, place.z, need);
  if (r.gap >= need) return;
  want.set(r.x, r.y, r.z).applyQuaternion(undo);
  const inward = min(0, v.dot(want));
  v.addScaledVector(want, -inward + (need - r.gap) * 24 * dt);
  const late = 0.25 * size - r.gap;
  if (late > 0) at.addScaledVector(want, late * (1 - exp(-dt * 12)));
}
