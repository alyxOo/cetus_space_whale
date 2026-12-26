// The young of a wild group: who has one, who minds it, and what the others are up to that a calf has to know.
import { Vector3 } from 'three';
import { clamp, min } from '../../core/math.js';
import { createCalf } from '../calf.js';
import { shapeOf } from './shapes.js';

/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @typedef {ReturnType<typeof createCalf>} Calf */

const notes = { onBreath: null, onWhisper: null };
/** what happens when a wild calf breathes or whispers, set by life.js: { onBreath(body), onWhisper(body) } */
export const onCalf = (handlers) => Object.assign(notes, handlers);

/** @param {Member} member */
export function giveCalf(member, makeBody, seed) {
  const body = makeBody(member.group.species, { seed, age: 'calf' });
  const options = { seed, onBreath: (calf) => notes.onBreath?.(calf), onWhisper: (calf) => notes.onWhisper?.(calf) };
  member.calf = createCalf(member.body, body, options);
}

/**
 * calves of sperm whales swim with one female, then with another, but never with a bull who is their guest
 * @param {Group} group
 */
export function changeMinder({ members, random, L, clock }) {
  const from = members.find((m) => m.calf);
  const free = members.filter((m) => !m.calf && !m.body.bull);
  if (!from || !free.length || from.calf.mode !== 'beside') return;
  const to = random.pick(free);
  if (to.body.position.distanceTo(from.body.position) > 3 * L) return;
  to.calf = from.calf;
  from.calf = null;
  to.calf.adopt(to.body);
  to.former = from; // still skin to skin with it
  to.formerUntil = clock + 8;
}

const haven = new Vector3();
/** the middle of the wheel has room for each of them. k: the first, the second, ... */
const havenFor = ({ L, order, centre }, k) =>
  haven
    .set(0.2 * L * (k % 2 ? -1 : 1) * min(1, k), (k >> 1) * 0.15 * L, 0)
    .applyQuaternion(order)
    .add(centre);

const care = { danger: false, haven: null, resting: false, cruise: 0, range: 0.4 };
/**
 * every calf swims with whoever minds it
 * @param {Group} group
 */
export function moveCalves(group, dt) {
  const { mood, gap, L } = group;
  const { shelters } = shapeOf(group);
  care.danger = mood === 'flee' || mood === 'guard';
  care.resting = mood === 'rest';
  care.cruise = group.dash * 0.9;
  // where they swim close there is no room for long games
  care.range = clamp(0.1 + (0.35 * gap) / L, 0.12, 0.4);
  let k = 0;
  for (const { calf } of group.members) {
    if (!calf) continue;
    care.haven = shelters ? havenFor(group, k) : null;
    calf.update(dt, care);
    k++;
  }
}
