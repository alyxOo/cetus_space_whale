// What everybody does for itself, so that a group never swims like a block: it drifts out of its place, lives in a rhythm of its own, has ideas, and
// changes places with others.
import { Vector3 } from 'three';
import { abs, clamp, cos, floor, hypot, max, min, PI, sin, TAU } from '../../core/math.js';
import { clearance } from '../steering.js';
import { isBound } from './moods.js';
import { spacing } from './neighbours.js';
import { canRub, layDown, turnOf } from './rubbing.js';
import { shapeOf } from './shapes.js';

/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

/**
 * One idea and how far it has come
 * @typedef {object} Whim
 * @property {number} t      seconds since it began
 * @property {number} lasts  0 when there is none
 * @property {number} ahead  how far it leads out of its place, in body lengths
 * @property {number} side
 * @property {number} up
 * @property {number} early  below 1 it leaves quickly and comes back slowly, above 1 the other way round
 * @property {boolean} halves  it lies on its side meanwhile
 * @property {number} turns  it goes down to the ground and rubs on it, and rolls over so far meanwhile, see rubbing.js. 0: it does not
 * @property {Member | null} mate  with whom it is about to change places
 */

/**
 * The ideas they have. Which ones a species has, and how often, stands in social.js.
 * ahead, side, up  from, to: how far it goes in body lengths. lasts: seconds. early: see above
 * halves           how far it lies over meanwhile, 1 is on its back
 * over             it rolls all the way round
 * rubs             it goes down to the ground and lies there for a while, if there is one that it likes
 */
export const WHIMS = {
  sprint: { ahead: [1.2, 2.2], side: [0, 0.4], up: [-0.2, 0.2], lasts: [5, 8], early: 0.6 },
  lag: { ahead: [-2.2, -1.2], side: [0, 0.3], up: [-0.2, 0.2], lasts: [9, 15], early: 1.5 },
  aside: { ahead: [-0.4, 0.4], side: [0.8, 1.5], up: [-0.2, 0.3], lasts: [8, 13], early: 1 },
  leap: { ahead: [0.6, 1.2], side: [0, 0.2], up: [0.9, 1.4], lasts: [2.6, 3.4], early: 0.8 },
  soar: { ahead: [0, 0.6], side: [0.2, 0.7], up: [0.8, 1.6], lasts: [7, 11], early: 1, halves: 0.2 },
  tilt: { ahead: [-0.3, 0.3], side: [0, 0.3], up: [0, 0], lasts: [7, 14], early: 1, halves: 0.32 },
  roll: { ahead: [0, 0.3], side: [0, 0], up: [0, 0.2], lasts: [4, 5], early: 1, over: true },
  rub: { ahead: [-0.3, 0.4], side: [0.1, 0.6], up: [-1, -0.5], lasts: [19, 26], early: 1, rubs: true },
  // two neighbours change places: one goes ahead and above, the other behind and below
  swap: { lasts: [8, 11], one: { ahead: 0.8, side: 0, up: 0.3 }, other: { ahead: -0.6, side: 0, up: -0.3 } },
};
const KEEPS = 14; // seconds until the same one may change its place again
const BUSY = { rest: 0.45, play: 2 }; // how often they have ideas in these moods, compared with others

const way = new Vector3();
const between = new Vector3();

/** how much everybody may swim for itself at the moment, 1 is as much as its kind likes */
const freedom = (group) => (group.mood === 'follow' ? 0.6 : isBound(group) ? 0.3 : shapeOf(group).free);
/** a slow way there and back that never repeats itself, -1..1 */
export const wave = (t, a, b) => 0.65 * sin(t + a * 40) + 0.35 * sin(t * 2.3 + b * 40);

/* ---------------------------------------------------------------- out of its place and back */
/**
 * nobody keeps its place to the inch: it drifts ahead and back, to the side, up and down, and follows its ideas
 * @param {Member} member
 * @param {Vector3} place  where the shape wants it, is changed
 * @param {Scene} scene
 */
export function stray(member, place, dt, scene) {
  const { group } = member;
  const free = freedom(group) * group.L;
  drift(member, place, free);
  member.keep = max(0, member.keep - dt);
  if (member.whim.lasts > 0) followWhim(member, place, dt, scene);
  else if (free > 0.35 * group.L && !group.contact && group.near && (isBound(group) || !shapeOf(group).turns)) {
    const { mood, random, social } = group;
    member.whimAt -= dt * (BUSY[mood] ?? 1);
    if (member.whimAt >= 0) return;
    member.whimAt = random.span(...social.own.every);
    haveIdea(member, scene);
  }
}
function drift({ group, tempo, u, v, w }, place, free) {
  const { slow, stray: far } = group.social.own;
  const t = (group.clock * TAU * tempo) / slow;
  // where they swim close there is less room to the side
  const narrow = min(1, (0.12 * group.L + 0.35 * group.gap) / (far[1] * group.L));
  place.x += wave(t * 0.83, v, w) * far[1] * narrow * free;
  place.y += wave(t * 0.71, w, u) * far[2] * narrow * free;
  place.z += wave(t, u, v) * far[0] * free;
}
function followWhim(member, place, dt, scene) {
  const { group, whim } = member;
  whim.t += dt;
  const out = sin(PI * clamp(whim.t / whim.lasts) ** whim.early) ** 2 * group.L;
  place.x += whim.side * out;
  place.z += whim.ahead * out;
  if (whim.turns && group.body) layDown(member, place, scene);
  else place.y += whim.up * out;
  if (whim.mate && whim.t > 0.36 * whim.lasts) {
    // one is ahead of the other by now: across
    if (whim.mate.group === group) [member.slot, whim.mate.slot] = [whim.mate.slot, member.slot];
    whim.mate = null;
  }
  if (whim.t < whim.lasts) return;
  if (whim.halves || whim.turns) member.halves = 0;
  whim.lasts = whim.turns = 0;
}

/* ---------------------------------------------------------------- ideas */
function haveIdea(member, scene) {
  const { group } = member;
  const { random } = group;
  const kind = random.pick(group.social.own.whims);
  // a mother stays calm, for her young swims close beside her
  if (member.calf && kind !== 'lag') return;
  if (kind === 'swap') return swapWithNeighbour(member);
  const { halves, over, rubs } = WHIMS[kind];
  if (rubs && !canRub(member, scene)) return;
  if (halves || over || rubs) {
    if (!hasRoomToRoll(member)) return;
    if (over) member.body.turnedGoal += TAU * (random() < 0.5 ? 1 : -1);
    else if (halves) member.halves = halves * (random() < 0.5 ? 1 : -1);
  }
  if (findWayOut(member, WHIMS[kind], scene)) Object.assign(member.whim, { halves: !!halves, turns: rubs ? turnOf(member) : 0 });
  else {
    member.whim.lasts = 0;
    if (halves) member.halves = 0;
  }
}
/** whoever rolls over needs room for its fins */
function hasRoomToRoll(member) {
  const { group, outline } = member;
  const isClear = (other) => !other.outline || clearance(outline, other.outline, 0, 1.4 * group.fins).lack <= 0;
  return !outline || group.members.every((other) => other === member || isClear(other));
}

const setOut = (member, whim) => Object.assign(member.whim, { t: 0, early: 1, halves: false, turns: 0, mate: null }, whim);
/** tries four ways, first outward, then to the other side. True if one of them leads where nobody else is */
function findWayOut(member, { ahead, side, up, lasts, early }, scene) {
  const { random, mood } = member.group;
  const far = mood === 'rest' ? 0.4 : 1;
  const seconds = random.span(...lasts);
  for (let i = 0; i < 4; i++) {
    const out = member.home.x > 0 === i < 2 ? 1 : -1;
    setOut(member, {
      lasts: seconds,
      ahead: far * random.span(...ahead),
      side: far * out * random.span(...side),
      up: far * random.span(...up),
      early,
    });
    if (isFree(member, scene)) return true;
  }
  return false;
}
/** true if nobody has its place where the idea of this one leads */
function isFree(member, scene) {
  const { group, home, whim } = member;
  const { L } = group;
  way.set(whim.side * L, whim.up * L, whim.ahead * L);
  if (isBound(group) && leadsThroughYou(member, scene.you)) return false;
  const long = way.length();
  for (const other of group.members) {
    if (other === member) continue;
    // where the way comes closest to the other one. Along their bodies two have to be farther apart
    between.copy(other.home).sub(home);
    const t = clamp(between.dot(way) / max(long * long, 1e-6));
    between.addScaledVector(way, -t);
    if (t > 0 && hypot(between.x, between.y) < 2 * group.girth + 0.3 * L && abs(between.z) < 1.2 * L) return false;
  }
  return true;
}
function leadsThroughYou({ group: { fins, L }, home }, you) {
  for (let t = 0.3; t < 1.05; t += 0.35) {
    between.copy(home).addScaledVector(way, t);
    if (abs(between.x) < you.fins + fins && abs(between.y) < you.top + 0.5 * L && abs(between.z) < 0.6 * (you.length + L)) return true;
  }
  return false;
}

/* ---------------------------------------------------------------- changing places */
function swapWithNeighbour(member) {
  const { group } = member;
  // where they lie flank to flank nobody gets past
  if (group.gap < 0.3 * group.L && !isBound(group)) return;
  let mate = null;
  let least = 2.5 * spacing(group);
  for (const neighbour of group.members) {
    if (neighbour === member || neighbour.keep || neighbour.whim.lasts || !mayTrade(member, neighbour)) continue;
    const d = neighbour.home.distanceTo(member.home);
    if (d < least) [mate, least] = [neighbour, d];
  }
  if (!mate) return;
  member.keep = mate.keep = KEEPS;
  const { lasts, one, other } = WHIMS.swap;
  const seconds = group.random.span(...lasts);
  setOut(member, { ...one, lasts: seconds, mate });
  setOut(mate, { ...other, lasts: seconds });
}
/** in some shapes the first place is not for everybody */
const mayTrade = (a, b) => !shapeOf(a.group).led || (a.slot > 0 && b.slot > 0);

/**
 * Whoever is closer to the place of somebody else takes it. So nobody has to swim right through the group after a turn or when a new shape begins
 * @param {Group} group
 */
export function trade(group) {
  const { members } = group;
  const n = members.length;
  // where the places swim by themselves they are only given out once
  if (n < 2 || (shapeOf(group).turns && !isBound(group) && group.since > 5)) return;
  // a few pairs in every frame, one after the other
  for (let k = min(5, n - 1); k--;) {
    group.pair = (group.pair + 1) % (n * n);
    const a = members[floor(group.pair / n)];
    const b = members[group.pair % n];
    if (a.index >= b.index || a.keep > 0 || b.keep > 0 || !mayTrade(a, b)) continue;
    const now = a.place.distanceToSquared(a.home) + b.place.distanceToSquared(b.home);
    const then = a.place.distanceToSquared(b.home) + b.place.distanceToSquared(a.home);
    if (then >= now * 0.8 - (0.4 * group.L) ** 2) continue;
    [a.slot, b.slot] = [b.slot, a.slot];
    between.copy(a.home);
    a.home.copy(b.home);
    b.home.copy(between);
  }
}

/* ---------------------------------------------------------------- rhythm */
/** true while this one and its partner do things at the same moment, for the share of the time that stands in social.js */
export const inStep = ({ group, index }) => sin(group.clock * 0.11 + floor(index / 2) * 2.7) < -cos(PI * group.social.own.pairs);
/**
 * Everybody has its own rhythm. Two neighbours fall into step for a while, then each goes on at its own pace
 * @param {Group} group
 */
export function keepTime(group, dt) {
  const { members } = group;
  for (const member of members) {
    member.rhythm += dt * 1.5 * member.tempo;
    member.stroke += dt * 0.5 * member.tempo;
  }
  if (!group.social.own.pairs) return;
  for (let i = 1; i < members.length; i += 2) {
    const a = members[i - 1];
    const b = members[i];
    if (!inStep(a)) continue;
    const pull = sin(a.rhythm - b.rhythm) * 1.2 * dt;
    a.rhythm -= pull;
    b.rhythm += pull;
  }
}
