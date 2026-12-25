// Small talk and breathing, only where you could notice it. Talk comes in bouts: two of them call back and forth, then it is quiet for minutes.
// A singer sings a phrase or two and pauses. Nobody begins while others are heard.
import { cos, max, round, sqrt } from '../../core/math.js';
import { otherThan } from './member.js';
import { moodOf } from './moods.js';
import { shapeOf } from './shapes.js';
import { inStep } from './whims.js';

/** @import { Group } from './group.js' */
/** @import { Scene } from './scene.js' */

const AUDIBLE = 900; // units: farther away nobody notices them
/** a lone male. calls: how many phrases, pause: seconds from the beginning of one to the next, every: seconds of silence. For others see social.js */
const SINGER = { calls: [1, 2], pause: [9.5, 12], every: [45, 90] };
const SOUNDS = { call: 1.2, song: 9 }; // seconds that you can see it sound. How long a phrase is stands in audio/calls/humpback.js
const WAITS = [5, 20]; // seconds until they try again while others are heard
// seconds after which those come up who breathe together with another one, side by side or one after the other
const TOGETHER = [0.05, 0.35];
const IN_TURN = [0.2, 1.8];

/**
 * @param {Group} group
 * @param {Scene} scene
 */
export function talk(group, dt, scene) {
  if (group.far > AUDIBLE) return;
  const { events } = scene;
  if (group.social.talk) {
    const { silent, chatty } = moodOf(group);
    if (silent) group.calls = 0;
    else if ((group.chatAt -= chatty && !group.calls ? 2 * dt : dt) < 0) speak(group, scene);
  }
  if (group.spec.blowholes) breathe(group, dt, scene);
  for (const member of group.members)
    if (member.sign) {
      events.sign(member, group, member.sign);
      member.sign = '';
    }
}

function speak(group, scene) {
  const { random, callers } = group;
  const sings = group.mood === 'sing';
  const habit = sings ? SINGER : group.social.talk;
  // also in the middle of a conversation: it may have been out of earshot for a while, and others have begun
  if (!scene.mayTalk(group)) {
    group.calls = 0;
    group.chatAt = random.span(...WAITS);
    return;
  }
  if (!group.calls) {
    group.calls = round(random.span(...habit.calls));
    callers[0] = random.pick(group.members);
    callers[1] = otherThan(callers[0]);
  }
  const speaker = callers[group.calls % 2];
  group.calls--;
  speaker.sounding = sings ? SOUNDS.song : SOUNDS.call;
  scene.spoke(group);
  scene.events.chat(speaker, group, sings ? 'song' : (shapeOf(group).voice ?? 'call'));
  group.chatAt = random.span(...(group.calls ? habit.pause : habit.every));
}

/** nobody blows in the middle of a song, or through its own belly while it lies on its back */
const canBreathe = ({ body, sounding }) => sounding <= 0 && cos(body.turned) > 0.5;
/** Everybody comes up for air when it needs to. Neighbours in step breathe together, and in some kinds the whole group does at rest */
function breathe(group, dt, scene) {
  const { random, members, social, mood } = group;
  // in a large group each one takes a little longer, or the blows would never end
  const crowd = sqrt(max(1, members.length / 3));
  /** it comes up as well, that is soon, unless it would do so anyway */
  const takeAlong = (member, soon) => {
    if (member.breathAt < soon[1]) return;
    member.breathAt = random.span(...soon);
    member.follows = true;
  };
  members.forEach((member, i) => {
    if ((member.breathAt -= dt) > 0 || !canBreathe(member)) return;
    const { follows } = member;
    member.follows = false;
    member.breathAt = random.span(...social.breath) * crowd;
    scene.events.breathe(member.body);
    // whoever has been taken along takes nobody else along, or they would remind each other for ever
    if (follows) return;
    const mate = members[i ^ 1];
    if (mate && social.own.pairs && inStep(member)) takeAlong(mate, TOGETHER);
    if (!social.breathesInTurn || mood !== 'rest') return;
    for (const other of members) if (other !== member) takeAlong(other, IN_TURN);
  });
}
