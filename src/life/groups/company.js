// The places around you while a group swims in your frame: at your side when they travel with you, round you when they look at you, before you when
// they chase you away, below and behind you when they hunt. x is to your left, y up, z ahead.
import { cos, floor, max, min, PI, sin, sqrt, TAU } from '../../core/math.js';
import { feeling, MANNERS } from '../social.js';
import { NOSE } from '../steering.js';
import { rankOf, sideOf } from './neighbours.js';
import { relax } from './shapes.js';

/** @import { Vector3 } from 'three' */
/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Scene, You } from './scene.js' */

/* ---------------------------------------------------------------- they travel with you */
/**
 * Whoever swims at your flanks, half of them on each side.
 * gap    free water between you and the first one and from each to the next, in lengths of theirs
 * kin    the same if you are one of them
 * back   how far behind your middle, in lengths of yours
 * up     how much higher than you, in lengths of theirs
 */
const FLANKS = {
  humpback: { gap: 0.8, kin: 0.35, back: 0.2, up: 0 },
  bluewhale: { gap: 0.9, kin: 0.9, back: 0, up: 0 },
  spermwhale: { gap: 0.55, kin: 0.12, back: 0.15, up: 0 },
  narwhal: { gap: 0.7, kin: 0.3, back: 0.1, up: 0.1 },
  whaleshark: { gap: 0.8, kin: 0.8, back: 0.15, up: -0.35 },
};
const LINE = { gap: 0.6, kin: 0.12 }; // the same for orcas, who swim in one line with you
const GOLDEN = 2.39996; // rad. Turned by this much, one after the other, points cover a ball evenly
const LEADS = { ring: 4, first: 1.6, next: 1.7 }; // so many on a ring round your way, and in lengths of theirs from your nose to the first ring and from each to the next

const freeWater = (group, you, { gap, kin }) => (you.species === group.species ? kin : gap);
/** how far beside you the first one swims with this much free water */
const besideYou = (group, you, gap) => you.room + group.girth + gap * group.L;
/** and how much higher or lower it has to swim there, so that your fins and its own have room */
function pastYourFins(group, you, x) {
  const reach = you.fins + group.fins;
  return x < reach ? 0.6 * (you.depth + group.depth) * sqrt(1 - (x / reach) ** 2) : 0;
}

function atYourFlanks(group, { slot, v, w }, you, place) {
  const { L } = group;
  const habit = FLANKS[group.species];
  const gap = freeWater(group, you, habit);
  const first = besideYou(group, you, gap);
  const rank = floor(slot / 2) + 1;
  const x = first + (rank - 1) * (2 * group.girth + gap * L);
  const lift = (rank % 2 ? 1 : -1) * pastYourFins(group, you, first);
  place.set(sideOf(slot + 1) * x, (habit.up + (w - 0.5) * 0.4) * L + lift, -habit.back * you.length - rank * 0.2 * L + (v - 0.5) * 0.3 * L);
}

/** @type {Record<string, (group: Group, member: Member, you: You, place: Vector3) => void>} */
const TRAVEL_WITH_YOU = {
  humpback: atYourFlanks,
  bluewhale: atYourFlanks,
  spermwhale: atYourFlanks,
  narwhal: atYourFlanks,
  whaleshark: atYourFlanks,
  orca(group, { slot }, you, place) {
    // one line, you in the middle
    const { L } = group;
    const first = besideYou(group, you, freeWater(group, you, LINE));
    const rank = floor(slot / 2) + 1;
    const x = first + (rank - 1) * (2 * group.girth + 0.4 * L);
    place.set(sideOf(slot + 1) * x, (rank % 2 ? 1 : -1) * pastYourFins(group, you, first), -0.06 * you.length - 0.1 * L * rank);
  },
  dolphin(group, { slot, v, rhythm }, you, place) {
    // the wave in front of your head carries them. They weave, swap and cross in front of your nose
    const { L } = group;
    const row = floor(slot / 4);
    const k = slot % 4;
    const x = (k < 2 ? 1 : 2.4) * (k % 2 ? 1 : -1) * (0.3 * L + you.girth * 0.45);
    place.set(
      x * (0.92 + 0.2 * sin(rhythm * 0.13 + v * 9)),
      (k < 2 ? 0.2 : -0.2) * L + 0.3 * L * sin(rhythm),
      you.length * NOSE + L * (0.95 - 0.5 * (k >> 1) + row * 1.25),
    );
  },
  hammerhead(group, { slot, u }, you, place) {
    // a school around you
    const { L } = group;
    const a = slot * GOLDEN + group.clock * 0.03;
    const c = 1 - (2 * (slot + 0.5)) / group.members.length;
    const s = sqrt(1 - c * c);
    const r = 1 + 0.35 * u;
    place.set(
      cos(a) * s * r * (you.room + group.girth + 1.5 * L),
      sin(a) * s * r * (you.depth + group.depth + 1.1 * L),
      c * (you.length * 0.5 + 1.4 * L),
    );
  },
  manta(group, { slot }, you, place) {
    // a train above your back, along the way you came
    const { L, clock } = group;
    const y = you.top + group.depth + (0.75 + 0.12 * slot) * L + sin(clock * 0.45 - slot * 0.6) * 0.15 * L;
    place.set(sin(clock * 0.3 - slot * 0.5) * 0.6 * L, y, 0.2 * you.length - slot * 1.75 * L);
    you.track.bend(place, you.frame);
  },
};

/** Hammerheads that show you the way: rings of three or four before your nose, round the way that you swim, so that you see right through them */
function aheadOfYou(group, { slot, u }, you, place) {
  const { L, clock } = group;
  const { ring, first, next } = LEADS;
  const row = floor(slot / ring);
  const a = ((slot % ring) / ring) * TAU + row * 0.8 + clock * 0.22;
  const wide = you.room + you.fins * 0.5 + group.fins + (0.9 + 0.3 * row) * L;
  const high = max(you.top, you.depth) + group.depth + (0.9 + 0.3 * row) * L;
  place.set(cos(a) * wide, sin(a) * high, you.length * NOSE + (first + next * row + 0.3 * u) * L);
}

/* ---------------------------------------------------------------- they have come to look at you, or to get rid of you */
/** they swim round you and look at you with one eye. far: free water in units */
function roundYou(group, { slot, w }, you, place, far) {
  const { L } = group;
  const n = group.members.length;
  // so wide that everybody finds a place, at two heights
  const room = max(far, (n * 0.75 * L) / PI - (you.room + you.length * 0.5) * 0.5);
  const wide = you.room + group.fins + room;
  const long = you.length * 0.5 + L * 0.5 + room;
  // round and round, but not so fast that they fall behind in the bends
  const a = group.start + (slot / n) * TAU + group.clock * min(0.45, (group.cruise * 1.2) / (wide + long));
  place.set(cos(a) * wide, ((slot % 2 ? 0.5 : -0.3) + (w - 0.5) * 0.3) * L, sin(a) * long);
}

/** between you and everybody else, head on as long as you keep still */
function inYourWay(group, member, you, place, far) {
  const { L, clock } = group;
  const a = (member.slot - (group.members.length - 1) / 2) * 0.5 + 0.2 * sin(clock * 0.3 + member.u * 6);
  place.set(sin(a) * (you.room + far), 0.1 * L * sin(clock * 0.4 + member.v * 6), cos(a) * (you.length * 0.6 + L * 0.6 + far));
  member.face.set(-sin(a), 0, -cos(a));
  member.back.set(0, 1, 0);
  member.hold = 0.85;
}

/** hunters come from behind and below, side by side and without a sound */
function behindYou(group, { slot }, you, place, far) {
  const { L } = group;
  place.set(
    sideOf(slot) * rankOf(slot) * (2 * group.fins + 0.3 * L),
    -0.5 * L - you.depth,
    -(you.length * 0.5 + L * 0.6 + far * (0.7 + 0.3 * sin(group.clock * 0.2))),
  );
}
const LOOK_AT_YOU = { curious: roundYou, drive: inYourWay, hunt: behindYou };

/**
 * where a member belongs while its group swims with you, seen from your frame, and the pose it takes there
 * @param {Group} group
 * @param {Member} member
 * @param {You} you
 * @param {Vector3} place  is written
 */
export function placeInCompany(group, member, you, place) {
  relax(member);
  if (group.leads) return aheadOfYou(group, member, you, place);
  if (group.mood === 'follow') return TRAVEL_WITH_YOU[group.species](group, member, you, place);
  const far = group.social.near * MANNERS[feeling(group.species, you.species)].distance * group.L;
  LOOK_AT_YOU[group.mood](group, member, you, place, far);
}
