// How one animal swims to its place: where that place is right now, how fast it has to be to get there, where its nose points, and the stroke that
// takes it along. It never slides sideways and never swims backward.
import { Quaternion, Vector3 } from 'three';
import { abs, clamp, cos, damp, ease, hypot, lerp, max, min, PI, sin, smoothstep, TAU } from '../../core/math.js';
import { NOSE, share, steer, TAIL, taper } from '../steering.js';
import { placeInCompany } from './company.js';
import { keepOff, watchSurface, wayThroughIce } from './depths.js';
import { isBound, moodOf } from './moods.js';
import { lieDown } from './rubbing.js';
import { placeInShape, shapeOf } from './shapes.js';
import { closeGap } from './touching.js';
import { rideWave } from './wave.js';
import { stray, wave } from './whims.js';

/** @import { Frame } from './frame.js' */
/** @import { Member } from './member.js' */
/** @import { Carrier, Scene } from './scene.js' */

const FLOW = 34; // units a second: no faster does the water stream past those who swim with you, however fast you are
const GRIP = { usual: 1.3, flees: 2, loops: 3 }; // how briskly the nose follows, per second
const TURNS = { usual: 1.1, loops: 1.6 }; // how fast it turns at most, compared with its kind in data/species.js
const LIES = { side: 0.2, up: 0.08 }; // how far the nose points past the way of the group while it hardly moves, in rad
const WANDERS = { side: 0.085, up: 0.045 }; // the same while it swims
const LEAN = { share: 0.55, most: 0.85 }; // how far it leans into a turn, for each rad/s and at most, in rad
const ANSWERS = { usual: 3.3, loop: 6.5 }; // seconds that it takes to answer with its body, see gesture in social.js
const LOOP = { wide: 1.05, over: 0.82 }; // such a loop, from its middle, in body lengths, and the share of the time after which only the nose comes up
const STILL = { begins: 6, ends: 1.2 }; // how quickly the stream stops for it and comes back, per second

const wanted = new Vector3(); // where it should be, in the frame
const step = new Vector3();
const wish = new Vector3(); // the speed it would like to have
const water = new Vector3(); // how it moves through the water around it
const nose = new Vector3();
const above = new Vector3();
const undo = new Quaternion();

/**
 * One step of one animal
 * @param {Member} member
 * @param {Scene} scene
 * @param {Frame} frame  in which its place is measured, that of its group or yours
 */
export function swimMember(member, dt, scene, frame) {
  const { group, body } = member;
  const { carrier } = group.task ?? scene; // whoever does something for you is taken along by its own frame, which hurries there
  findPlace(member, dt, scene, frame);
  glidePlace(member, dt, scene, frame);
  // the water moves with you when they follow you
  if (group.carried > 0) body.position.addScaledVector(carrier.shift, group.carried);
  const flow = group.carried * min(carrier.speed, FLOW) * (1 - standStill(member, carrier, dt));
  const off = (member.off = chooseSpeed(member, dt, frame));
  water.copy(member.velocity);
  if (flow > 0) water.addScaledVector(carrier.forward, flow);
  const through = water.length();
  pointNose(member, dt, frame, off, through);
  swimAhead(member, dt, carrier, flow, through); // step is how fast it swims from now on
  if (group.body && group.far < 3000) {
    // whoever wants to lie on the ground is not pushed off until it has got away again
    if (member.whim.turns || member.rubs > 0.01) lieDown(member, group.body, scene.world, dt);
    else keepOff(member, group.body, scene.world, dt, isBound(group) || group.dives || group.leaps);
    watchSurface(member, group.body, scene);
  }
  rideWave(member, step, dt, scene);
  pose(member, dt, through);
}

/**
 * Whoever turns a somersault stays beside you as if both of you stood still, or the stream would sweep it away. 0..1, it comes back when the nose
 * points along it again
 */
function standStill(member, carrier, dt) {
  if (member.loops) member.still = damp(member.still, 1, STILL.begins, dt);
  else if (member.still > 0)
    member.still = damp(member.still, 0, STILL.ends * clamp(2 * member.body.forward.dot(carrier.forward) - 0.8), dt);
  return ease(member.still);
}

/* ---------------------------------------------------------------- where its place is */
/** where the shape, its own ideas and a touch want it to be */
function findPlace(member, dt, scene, frame) {
  const { group } = member;
  if (isBound(group)) placeInCompany(group, member, scene.you, wanted);
  else placeInShape(group, member, wanted);
  member.home.copy(wanted);
  stray(member, wanted, dt, scene);
  if (group.contact) closeGap(member, wanted, scene, frame);
  if (member.gesture > 0 && group.social.gesture === 'loop') turnLoop(member, wanted, frame);
  if (isBound(group) && wayThroughIce(member, group.body, scene, step))
    wanted.copy(step).sub(frame.centre).applyQuaternion(undo.copy(frame.heading).invert());
}
/** One somersault backward on the spot: up and over, its back to the inside. It ends where and as it began */
function turnLoop(member, place, frame) {
  const { group, body, spot, way, back, gesture } = member;
  if (gesture === 1) {
    // first it swims to its place
    if (member.off > 0.6 * group.L) return;
    spot.copy(member.place);
    way.copy(body.forward).applyQuaternion(undo.copy(frame.heading).invert()).setY(0).normalize();
  }
  const a = TAU * min(1, (1 - gesture) / LOOP.over);
  const r = LOOP.wide * group.L;
  place.copy(spot).addScaledVector(way, r * sin(a));
  place.y += r * (1 - cos(a));
  back.copy(way).multiplyScalar(-sin(a)).setY(cos(a));
  member.loops = true;
}

const last = new Vector3();
/** its place glides there through the frame, never faster than the animal can swim */
function glidePlace(member, dt, scene, frame) {
  const { group, body, place, close } = member;
  const bound = isBound(group);
  last.copy(place);
  step.copy(wanted).sub(place);
  const far = step.length();
  const rate = member.loops || (!bound && shapeOf(group).turns) ? 2.5 : 0.8 + 3 * close;
  // far away nobody sees how fast they catch up
  const catchUp = bound ? max(0, far - 70) * 0.7 : 0;
  const pace = min(far * rate, paceOfPlace(member) + 0.4 * close * body.length + catchUp);
  if (far > 1e-4) place.addScaledVector(step, (pace * dt) / far);
  // whoever gives way takes its place along
  if (member.dodge.lengthSq() > 0) {
    step.copy(member.dodge).applyQuaternion(undo.copy(frame.heading).invert());
    place.addScaledVector(step, 0.8 * dt);
  }
  if (bound) passAround(place, scene.you, body);
  member.pace.copy(place).sub(last).divideScalar(dt);
}
/** units a second. In quiet moods nobody is in a hurry */
function paceOfPlace({ group, whim }) {
  if (isBound(group)) return group.dash;
  if (group.task) return group.task.isAway ? group.dash : 0;
  if (shapeOf(group).turns) return max(group.cruise * 1.6, group.L * 1.4);
  if (moodOf(group).hasty) return 0.3 * group.speed + group.L;
  if (whim.turns) return 0.35 * group.speed + 0.5 * group.dash; // the way to the ground is long
  return 0.35 * group.speed + (whim.lasts ? 0.5 : 0.22) * group.L;
}
/** the way to a place on your other side leads round you, not through you */
function passAround(place, you, body) {
  const z = clamp(place.z, (TAIL + 0.03) * you.length, (NOSE - 0.02) * you.length);
  let x = place.x;
  let y = place.y;
  let ahead = place.z - z;
  const d = hypot(x, y, ahead);
  if (d < 1e-3) return place.set(0, you.depth + body.depth, place.z);
  x /= d;
  y /= d;
  ahead /= d;
  const need =
    hypot(x * you.girth, y * you.depth) * taper(z / you.length) +
    hypot(x * body.girth, y * body.depth, ahead * 0.55 * body.length) +
    0.05 * body.length;
  if (d < need) place.set(x * need, y * need, z + ahead * need);
}

/* ---------------------------------------------------------------- how fast it swims there */
/** As fast as its place moves, faster if it is behind, slower if it is ahead. Returns how far it is from its place */
function chooseSpeed(member, dt, frame) {
  const { group, body, place, close, dodge } = member;
  const L = body.length;
  wish.copy(member.pace);
  addSwing(place, frame.rates, wish);
  wish.applyQuaternion(frame.heading);
  if (isBound(group) || group.task) wish.clampLength(0, group.dash * 1.2);
  else {
    noticeTurn(member, dt);
    wish.addScaledVector(member.course, group.speed);
  }
  // whoever touches somebody goes along with every move of the other
  if (close > 0 && group.contact?.a) wish.lerp(group.contact.a.velocity, close);
  step.copy(place).applyQuaternion(frame.heading).add(frame.centre).sub(body.position);
  const off = step.length();
  const hurry = min(off * (1.1 * member.care + 2 * close), lerp(group.cruise * 0.9, group.dash * 1.1, smoothstep(0.6 * L, 7 * L, off)));
  if (off > 1e-4) wish.addScaledVector(step, hurry / off);
  wish.add(dodge);
  member.velocity.lerp(wish, share(2.4 + 5 * min(1, dodge.length() / (0.4 * L)) + 3 * close, dt));
  return off;
}
/** in a frame that turns the places move too, the outer ones faster */
function addSwing(place, rates, out) {
  out.x += rates.y * place.z - rates.z * place.y;
  out.y += rates.z * place.x - rates.x * place.z;
  out.z += rates.x * place.y - rates.y * place.x;
}
/** it notices a turn a moment after the others, and later still the farther behind it swims */
function noticeTurn({ group, place, course, v }, dt) {
  const behind = clamp(0.5 - place.z / (2 * group.wide));
  const late = group.social.own.late * (0.25 + 0.7 * v + behind) * (group.mood === 'flee' ? 0.4 : 1);
  course.lerp(group.forward, share(1 / late, dt)).normalize();
}

/* ---------------------------------------------------------------- where its nose points */
/** along its way through the water, or as the shape asks when it hardly moves. off: how far it is from its place, through: how fast it swims */
function pointNose(member, dt, frame, off, through) {
  const { group, body, motion, loops } = member;
  const L = body.length;
  // first it swims to its place, then it takes up the pose
  const hold = member.hold * (1 - smoothstep(0.35 * L, 1.1 * L, off));
  const goes = smoothstep(0.12 * L, 0.55 * L, through) * (1 - hold);
  if (hold > 0) nose.copy(member.face).applyQuaternion(frame.heading).normalize();
  else lookAbout(member, frame);
  if (goes > 0) {
    nose.multiplyScalar(1 - goes).addScaledVector(water, goes / max(through, 1e-3));
    wander(member, goes);
  }
  if (nose.lengthSq() < 1e-3) nose.copy(body.forward);
  nose.normalize();
  if (hold > 0 || loops || member.outward) above.copy(member.back).applyQuaternion(frame.heading).normalize();
  else above.copy(frame.ceiling);
  motion.grip = loops ? GRIP.loops : group.mood === 'flee' ? GRIP.flees : GRIP.usual;
  motion.most = group.spec.swim.turn * (loops ? TURNS.loops : TURNS.usual);
  steer(body, motion, nose, above, dt);
}
/** nobody lies exactly parallel to its neighbour */
function lookAbout({ group, tempo, u, v, w }, frame) {
  const t = group.clock * 0.21 * tempo;
  nose
    .set(LIES.side * wave(t, w, v), LIES.up * wave(t * 1.3, v, u), 1)
    .applyQuaternion(frame.course)
    .normalize();
}
/** and nobody swims along a ruler: the nose wanders a little to either side */
function wander({ group, body, tempo, close, u, v, w }, goes) {
  const t = (group.clock * tempo * 9) / group.social.own.slow;
  const far = goes * (1 - close) * (group.mood === 'flee' ? 0.4 : 1);
  nose.addScaledVector(body.right, WANDERS.side * far * wave(t, v, w)).addScaledVector(body.up, WANDERS.up * far * wave(t * 0.8, w, u));
}

/* ---------------------------------------------------------------- the stroke */
const slip = new Vector3();
/**
 * it swims along its nose, with a little slip to the side
 * @param {Member} member
 * @param {Carrier} carrier
 * @param {number} flow  how fast the water of the carrier streams past it
 */
function swimAhead(member, dt, carrier, flow, through) {
  const { group, body, close } = member;
  const L = body.length;
  const along = water.dot(body.forward);
  slip.copy(water).addScaledVector(body.forward, -along);
  const sideways = hypot(slip.x, slip.y, slip.z);
  const most = (0.16 + 0.1 * smoothstep(0, 1, through / group.cruise)) * L + flow * 0.12 + 0.7 * member.dodge.length() + 0.3 * close * L;
  if (sideways > most) slip.multiplyScalar(most / sideways);
  const go = max(along, -0.12 * L);
  step.copy(slip).addScaledVector(body.forward, go);
  if (flow > 0) step.addScaledVector(carrier.forward, -flow);
  body.position.addScaledVector(step.add(member.push), dt);
  // whoever gets faster beats its tail, whoever falls back glides
  member.effort = damp(member.effort, clamp((max(0, go) - body.speed) / (0.25 * L), -0.5, 1), 2, dt);
  body.speed = damp(body.speed, max(0, go), 3, dt);
}

const laid = { strength: 0 }; // with how much of its weight it lies on the ground
/** fins, mouth, throat and the roll about its own axis */
function pose(member, dt, through) {
  const { group, body, motion, halves } = member;
  const bite = max(member.bite, member.eats);
  if (abs(halves - member.turnedBy) > 0.01) {
    body.turnedGoal += (halves - member.turnedBy) * PI;
    member.turnedBy = halves;
  }
  body.lean = damp(body.lean, clamp(-motion.yaw * LEAN.share, -LEAN.most, LEAN.most), 2.6, dt);
  body.gape = damp(body.gape, bite, 6, dt);
  body.pouch = bite > 0.9 ? damp(body.pouch, 1, 1.6, dt) : max(0, body.pouch - dt * 0.17);
  member.sounding = max(0, member.sounding - dt);
  body.voice = min(1, member.sounding * 2);
  if (member.gesture > 0) {
    // a loop has not begun before it swims it
    member.gesture -= dt / (group.social.gesture !== 'loop' ? ANSWERS.usual : member.loops ? ANSWERS.loop : Infinity);
    if (member.gesture <= 0) member.halves = 0;
  }
  // everybody beats its tail at a pace of its own, a while a little quicker, a while a little slower
  const quicker = 0.1 * (0.5 + 0.5 * sin(member.stroke)) * (0.4 + member.u);
  const fast = clamp(smoothstep(group.cruise * 1.2, group.dash, through) + quicker);
  const effort = clamp(member.effort + 0.12 * sin(member.stroke * 0.7 + member.v * 6), -0.6, 1);
  laid.strength = member.rubs;
  body.swim(dt, { yaw: motion.yaw, lift: motion.lift, fast, effort, touch: laid });
  body.place();
}
