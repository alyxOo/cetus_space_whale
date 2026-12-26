// What the groups that swim with you can be asked for, see play/company.js: to go to work somewhere and come back, to lead the way, to open their mouths and to say
// something.
import { comeBack, sendOut } from '../groups.js';

/** @import { Group } from '../groups/group.js' */

/** scene: the one that all groups share. voices: see voices.js */
export const createHelping = ({ scene, groups, voices, chance }) => ({
  /** Those who swim with you. Your own young that are grown and stay with you are among them, but nobody who is only saying goodbye. @returns {Group[]} */
  helpers: () => groups.filter((g) => g.mood === 'follow' && !(g.kin && g.until < Infinity)),
  /** they leave your side and work round a place in the world. task: { shape, place, wide }, see groups/tasks.js */
  sendOut: (group, task) => sendOut(group, task, scene),
  /** And come back to you. atOnce: without waiting until you have left the middle of them @param {Group} group @param {boolean} [atOnce] */
  callBack: (group, atOnce) => comeBack(group, atOnce),
  /** they swim ahead of you and show the way, or no longer @param {Group} group @param {boolean} isAhead */
  lead(group, isAhead) {
    group.leads = isAhead && group.mood === 'follow';
  },
  /** its mouth, 0 shut to 1 wide open, until somebody says something else @param {import('../groups/member.js').Member} member @param {number} open */
  gape(member, open) {
    member.eats = open;
  },
  /**
   * One of them says something, with a ring of light. kind: call, answer, song or click. power: how bright that is, strength: how loud it sounds. Returns who it was
   * @param {Group} group @param {string} kind
   * @param {{ power?: number, strength?: number, member?: import('../groups/member.js').Member }} [how]
   */
  say(group, kind, { power = 0.6, strength = 0.7, member = chance.pick(group.members) } = {}) {
    member.sounding = 1.3;
    scene.spoke(group);
    voices.ring(member.body, power);
    voices.sound(member.body, group, kind, { strength });
    return member;
  },
});
