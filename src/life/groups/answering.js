// What a group does when it hears somebody. It flees, closes ranks or comes closer, and one of them answers. After some answers they swim along with
// you for a while, until they say goodbye. How close they come and how readily they answer stands in social/pairs.js.
import { max, min, TAU } from '../../core/math.js';
import { feeling, MANNERS, SOCIAL } from '../social.js';
import { chooseGoal } from './goals.js';
import { attend, begin, isBound } from './moods.js';
import { TOO_FAST } from './scene.js';

/** @import { Vector3 } from 'three' */
/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

/**
 * A sound that somebody made
 * @typedef {object} Sound
 * @property {string} species
 * @property {string} kind        call, song or click
 * @property {Vector3} from
 * @property {number} at          the time when it arrives
 * @property {number} [strength]  how loud it was, 1 is usual. arrival() has taken care of that already
 * @property {boolean} [answers]  whether it is this group that answers. Without it they decide themselves
 * @property {number} [late]      seconds that they wait longer than usual
 *
 * @typedef {Pick<Sound, 'species' | 'kind' | 'from' | 'at' | 'answers' | 'late'>} Heard
 */

const FISH_HEAR = 700; // units: from farther away no fish notices a voice, however strong it is
/** seconds that a mood lasts after a sound */
const LASTS = { flee: [9, 14], guard: [18, 28], wary: [9, 14], drive: [16, 24], hunt: [14, 22], curious: [12, 20] };
/** seconds: stays: so much longer they swim along, listens: so long they go on with what they do, deaf: then it is news again, looks: so much longer they look */
const SONG = { stays: 1.5, listens: 14, deaf: 6, looks: 8 };
const CALLED = 25; // seconds that they stay with you at least after you have called
const CLOSEST = 0.75; // how often whoever is closest answers. Now and then it is somebody else
const RESTLESS = [80, 150]; // seconds until they come by again after they have said goodbye

/**
 * When a sound arrives there, or never. How far it gets depends on whose voice it is
 * @param {Group} group
 * @param {{ from: Vector3, species: string, strength: number }} sound
 * @param {number} time  when it was made
 * @param {number} speedOfSound
 */
export function arrival(group, { from, species, strength }, time, speedOfSound) {
  const far = group.centre.distanceTo(from);
  const reach = min(SOCIAL[species].carries * strength, group.spec.voice === 'none' ? FISH_HEAR : Infinity);
  return far > reach ? Infinity : time + far / speedOfSound;
}

/**
 * A sound is on its way. The nearest news wins
 * @param {Group} group
 * @param {Sound} sound
 */
export function hear(group, { from, species, kind, at, answers, late = 0 }) {
  if (group.heard && group.heard.at < at) {
    if (answers) group.heard.answers = true;
    return;
  }
  group.heard = { species, kind, from: from.clone(), at, answers, late };
}

/* ---------------------------------------------------------------- who answers */
/**
 * One call, one answer. Returns the group that gives it and the one that may join in later: those you are talking with already, then whoever is
 * closest
 * @param {Group[]} groups
 * @param {Vector3} from
 * @param {string} species
 */
export function repliers(groups, from, species) {
  let [first, second] = [null, null];
  let [least, next] = [Infinity, Infinity];
  for (const group of groups) {
    const far = distanceToCaller(group, from, species);
    if (far < least) {
      [second, next] = [first, least];
      [first, least] = [group, far];
    } else if (far < next) [second, next] = [group, far];
  }
  return [first, second];
}
/** Friends that swim along with you let the others go first, as if they were farther away. Infinity for those who keep silent */
function distanceToCaller(group, from, species) {
  const tells = feeling(group.species, species);
  const { answers, closer } = MANNERS[tells];
  if (!answers || tells === 'guard') return Infinity;
  let far = closest(group, from).body.position.distanceTo(from);
  if (group.mood === 'follow') far = 3 * far + 300;
  else if (group.exchanges) far *= 0.5;
  return closer ? far : far * 1.5;
}
/** @returns {Member} */
function closest({ members }, place) {
  let best = members[0];
  let least = Infinity;
  for (const member of members) {
    const d = member.body.position.distanceToSquared(place);
    if (d < least) [best, least] = [member, d];
  }
  return best;
}

/* ---------------------------------------------------------------- what comes of it */
/**
 * reacts to a sound that has arrived by now, and gives the answer that is due
 * @param {Group} group
 * @param {Scene} scene
 */
export function listen(group, scene) {
  if (group.heard && scene.time >= group.heard.at) react(group, scene);
  if (scene.time >= group.replyAt) reply(group, scene);
}

function react(group, scene) {
  const { heard, random, members } = group;
  const sings = heard.kind === 'song';
  const tells = feeling(group.species, heard.species);
  const { closer, answers } = MANNERS[tells];
  group.heard = null;
  if (!closer) group.from.copy(heard.from); // that is where the danger is
  for (const member of members) member.lookFor = 0; // everybody looks up
  if (tells === 'flee' || tells === 'guard') return begin(group, tells, random.span(...LASTS[tells]));
  if (tells === 'wary' && group.far < 400) begin(group, 'wary', random.span(...LASTS.wary));
  // whoever has been chosen to answer the song does so, news or not
  if (sings && !isNews(group, scene) && !heard.answers) return;
  if (heard.answers ?? random() < answers) planReply(group, scene, heard);
  if (group.mood === 'follow') group.until = max(group.until, scene.time + CALLED);
  else if (closer && group.far < 900 && scene.carrier.speed < TOO_FAST) {
    const mood = tells === 'drive' || tells === 'hunt' ? tells : 'curious';
    attend(group, mood, random.span(...LASTS[mood]) + (sings && mood === 'curious' ? SONG.looks : 0));
  }
}
/** a long song is one message, not thirty, but they listen until it ends */
function isNews(group, scene) {
  if (group.mood === 'follow') group.until += SONG.stays;
  else if (!isBound(group)) group.lasts = max(group.lasts, group.since + SONG.listens);
  if (scene.time < group.deaf) return false;
  group.deaf = scene.time + SONG.deaf;
  return true;
}

function planReply(group, scene, { from, late }) {
  const { random, social } = group;
  group.replier = random() < CLOSEST ? closest(group, from) : random.pick(group.members);
  group.replyAt = scene.time + random.span(...social.answer) + late;
}
function reply(group, scene) {
  const { replier } = group;
  const { gesture } = group.social;
  group.replyAt = Infinity;
  group.exchanges++;
  scene.spoke(group);
  scene.events.answer(replier, group);
  const { joins } = MANNERS[feeling(group.species, scene.player.species)];
  if (joins && isBound(group) && group.mood !== 'follow' && (group.exchanges >= joins || group.friend)) join(group, scene);
  // last of all, because everybody is at ease again when a new mood begins
  if (gesture) replyWithBody(replier, gesture);
  else replier.sounding = 1.3;
}
/** the loop is swum in swimming.js */
function replyWithBody(member, gesture) {
  const side = member.u > 0.5 ? 1 : -1;
  member.gesture = 1;
  if (gesture === 'roll') member.body.turnedGoal += TAU * side;
  if (gesture === 'tilt') member.halves = 0.4 * side;
}

/* ---------------------------------------------------------------- swimming along */
/**
 * from now on they travel with you
 * @param {Group} group
 * @param {Scene} scene
 */
export function join(group, scene) {
  const { random, social } = group;
  attend(group, 'follow', Infinity);
  group.until = scene.time + random.span(...social.together) * MANNERS[feeling(group.species, scene.player.species)].stays;
  group.exchanges = 0;
  scene.events.join(group);
}
/**
 * They swim off, how long and how far stands in groups.js. Whoever has been travelling with you says so
 * @param {Group} group
 * @param {Scene} scene
 */
export function sayGoodbye(group, scene) {
  const together = group.mood === 'follow';
  begin(group, 'leave');
  group.restless = group.random.span(...RESTLESS);
  chooseGoal(group, scene);
  if (!together) return;
  const [speaker] = group.members;
  speaker.sounding = 1.3;
  scene.spoke(group);
  scene.events.leave(speaker, group);
}
