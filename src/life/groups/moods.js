// What a group is up to: which moods there are, how one begins, and what comes next in the course of its day.
import { min } from '../../core/math.js';
import { fit } from './neighbours.js';
import { relax, shapeOf, SHAPES } from './shapes.js';

/** @import { Group } from './group.js' */

/**
 * @typedef {object} Mood
 * @property {string} [shape]     the shape that belongs to it, unless the species has one of its own in social.js. Without either they swim as when
 *   they travel
 * @property {boolean} [withYou]  they swim in your frame instead of their own
 * @property {boolean} [hasty]    everybody hurries to its place
 * @property {boolean} [gentle]   two of them may touch
 * @property {boolean} [chatty]   they talk twice as often
 * @property {boolean} [silent]   whoever sleeps, hunts or hides says nothing
 */

/** @type {Record<string, Mood>} */
const MOODS = {
  // their day. How long each of them lasts, how often it comes and how close they swim stands in social.js
  travel: {},
  feed: {},
  rest: { gentle: true, silent: true },
  social: { gentle: true, chatty: true },
  play: { gentle: true, chatty: true },
  sing: {},
  // when something frightens them, and when they have said goodbye
  flee: { shape: 'tight', hasty: true, silent: true },
  wary: { shape: 'loose', hasty: true, silent: true },
  guard: { shape: 'rosette', hasty: true, silent: true },
  leave: {},
  // when it is about you: they look at you, swim along, chase you away or follow you silently
  curious: { withYou: true },
  follow: { withYou: true },
  drive: { withYou: true },
  hunt: { withYou: true, silent: true },
};
const SPELL = [10, 16]; // seconds, for moods that are not in social.js
const SINGS = 0.2; // how often a lone male sings instead, where it is warm
const EATS_IN_THE_WARMTH = 0.3; // whoever finds its food in the cold eats hardly anything in the warm places: so much of its usual share

/** @param {Group} group */
export const moodOf = (group) => MOODS[group.mood];
/**
 * true while they are here because of you: they look at you, swim along, or have left your side for a moment to do something for you
 * @param {Group} group
 */
export const isWithYou = (group) => !!moodOf(group).withYou;
/**
 * true while their places are measured in your frame
 * @param {Group} group
 */
export const isBound = (group) => isWithYou(group) && !group.task;

const sum = (numbers) => numbers.reduce((all, n) => all + n, 0);
/** the same numbers, so large that they make one whole */
const shared = (numbers) => numbers.map((n) => n / sum(numbers));
/**
 * How often each mood has to begin so that they spend their time the way their day says: short ones more often than long ones, and usual ones more
 * often still, because none comes twice in a row. If it begins with the chance c, and another one was there with 1 - c, it takes c * (1 - c) of the turns
 */
function chancesOf({ social, home }) {
  const moods = Object.keys(social.day);
  const share = (mood) => social.day[mood] * (mood === 'feed' && home.cold === false ? EATS_IN_THE_WARMTH : 1);
  const turns = shared(moods.map((mood) => share(mood) / sum(social.spell[mood])));
  let chances = turns;
  for (let i = 0; i < 30; i++) chances = shared(turns.map((turn, k) => turn / (1 - chances[k])));
  return new Map(moods.map((mood, k) => [mood, chances[k]]));
}

/** @param {Group} group */
export function pickMood(group) {
  const { random, home, social, mood: last } = group;
  if (group.underway) return 'travel';
  if (social.shape.sing && group.members.length === 1 && !home.cold && random() < SINGS && last !== 'sing') return 'sing';
  const chances = chancesOf(group);
  chances.delete(last);
  let k = random() * sum([...chances.values()]);
  for (const [mood, chance] of chances) if ((k -= chance) <= 0) return mood;
  return 'travel';
}

function pickShape({ random, social, members }, mood) {
  const usual = social.shape[mood] ?? MOODS[mood].shape ?? social.shape.travel;
  const name = Array.isArray(usual) ? random.pick(usual) : usual;
  return members.length === 1 && SHAPES[name].needsTwo ? 'loose' : name;
}

/**
 * starts a mood. seconds: how long, or as long as this species usually does
 * @param {Group} group
 * @param {string} mood
 * @param {number} [seconds]
 */
export function begin(group, mood, seconds) {
  const { random, social, shape: last } = group;
  const wasBound = isBound(group);
  group.task = null;
  group.leads = false;
  group.mood = mood;
  group.since = 0;
  group.lasts = seconds ?? random.span(...(social.spell[mood] ?? SPELL));
  group.shape = pickShape(group, mood);
  group.gap = (social.gap[mood] ?? social.gap.travel) * group.L;
  fit(group);
  if (group.contact) group.contact.b.close = 0;
  group.contact = null;
  const { begins, follows } = shapeOf(group);
  if (begins && group.shape !== last) group.clock = 0;
  if (follows) group.track.reset(group.centre, group.forward);
  for (const member of group.members) {
    relax(member);
    member.halves = member.gesture = 0;
  }
  if (isBound(group) !== wasBound) group.reframe = true;
  if (mood === 'sing') group.chatAt = min(group.chatAt, random.span(3, 8));
}

/**
 * They turn to you: from now on their places are measured in your frame
 * @param {Group} group
 * @param {'curious' | 'follow' | 'drive' | 'hunt'} mood
 * @param {number} seconds
 */
export function attend(group, mood, seconds) {
  begin(group, mood, seconds);
  if (mood === 'follow') group.friend = true;
}
