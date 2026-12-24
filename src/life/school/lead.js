// Where a school is going as a whole: it swims to its goal in curves, closes up into a ball and opens again.
import { atan2, clamp, cos, lerp, round, sin, sqrt, TAU, v3 } from '../../core/math.js';
import { passTurnBack, pullAlong } from './stream.js';

const HURRY = 1.9; // how much faster it swims while it is hunted
const way = v3(); // to the goal

/** carries the middle of a school along. Its front turns first, and the turn runs back through the stream */
export function lead(school, dt) {
  const { spec, centre, goal, aim, heading } = school;
  const streams = spec.shape === 'stream';
  const left = way.subVectors(goal, centre).length();
  closeUp(school, left, dt);
  if (left > 0.01) way.divideScalar(left);
  else way.copy(aim);
  if (streams) swing(school);
  flatten(way);
  veer(aim, way, dt * (streams ? 0.85 : 0.35));
  school.pace = paceOf(school, left);
  passTurnBack(school, dt);
  centre.addScaledVector(heading, school.pace * dt);
  if (streams) pullAlong(school, dt);
  school.clock += dt;
}
/** a stream becomes a ball and unrolls again, a cloud closes ranks. left: how far it still has to go */
function closeUp(school, left, dt) {
  // a hunted school first hurries to its place as a stream
  const wanted = school.spec.shape === 'stream' && school.prey && left > school.long * 1.5 ? 0 : school.ballGoal;
  if (school.ball < 0.02 && wanted > 0.5) school.spin = school.random() < 0.5 ? -1 : 1;
  school.ball += clamp(wanted - school.ball, -dt * 0.35, dt * 0.35);
}
/** no stream swims straight for long */
function swing({ clock }) {
  const bend = sin(clock * 0.47) * 0.42 + sin(clock * 0.21 + 2) * 0.4;
  const { x, z } = way;
  way.set(x + z * bend, way.y + sin(clock * 0.33 + 1) * 0.16, z - x * bend);
}
/** never steeper than a ramp */
function flatten(direction) {
  direction.y = clamp(direction.y, -0.4, 0.4);
  const level = sqrt((1 - direction.y * direction.y) / (direction.x * direction.x + direction.z * direction.z + 1e-9));
  direction.x *= level;
  direction.z *= level;
}
/** turns a direction toward another the way fish do: round to the side, up and down only a little at a time. angle: the most it may turn */
function veer(out, goal, angle) {
  const yaw = atan2(out.x, out.z);
  const off = atan2(goal.x, goal.z) - yaw;
  const to = yaw + clamp(off - TAU * round(off / TAU), -angle, angle);
  const up = clamp(goal.y, out.y - angle * 0.5, out.y + angle * 0.5);
  const flat = sqrt(1 - up * up);
  return out.set(sin(to) * flat, up, cos(to) * flat);
}
/** how fast the whole school moves, in units a second. A ball turns more or less where it is, and so does a cloud */
function paceOf({ spec, prey, ball, ring }, left) {
  const pace = spec.speed * (prey ? HURRY : 1);
  if (spec.shape === 'stream') return pace * lerp(1, 0.2 * clamp(left / ring), ball);
  return pace * (0.3 * clamp(left / (ring * 2)) * (1 - 0.6 * ball));
}
