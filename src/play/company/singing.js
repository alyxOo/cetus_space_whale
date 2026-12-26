// Humpbacks sing along: rings of their song run to the sleeping world together with yours, it wakes sooner and takes less of your song. When you call they begin
// without you.
import { v3 } from '../../core/math.js';

const RINGS = 0.5; // seconds from one ring to the next, whoever sends it
/** how large one gets for a humpback, how long you see it, units a second that it is faster than you, and its light */
const RING = { grows: 30, seconds: 2.8, speed: 230, power: 1.6 };
const PHRASE = 6.5; // seconds from one voice to the next

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createSinging({ life, effects, flight, tints }, { chorus, alone }) {
  const way = v3();
  return {
    use: ({ hearing }) => hearing,
    /** by itself only as long as you sing */
    isTime: ({ singing }) => singing,
    begin(helper) {
      Object.assign(helper, { ringIn: 0, sayIn: 0, turn: 0 });
    },
    step(dt, helper, now, { hearing, singing, give }) {
      const { group } = helper;
      if (!hearing) return false;
      now.chorus = chorus;
      if (singing) Object.assign(helper, { left: 1.2, isUsed: true });
      else give(alone * dt);
      if ((helper.ringIn -= dt) <= 0) {
        helper.ringIn = RINGS;
        const { body } = group.members[helper.turn++ % group.members.length];
        const s = body.length / 12.6;
        way.subVectors(hearing.position, body.mouth).normalize();
        const look = { width: 0.045, speed: flight.speed + RING.speed, power: RING.power };
        effects.ring(body.mouth, way, s, RING.grows * s, RING.seconds, tints.humpback, look);
      }
      for (const member of group.members) member.sounding = 1; // they shine as whoever sings
      if ((helper.sayIn -= dt) <= 0) {
        helper.sayIn = PHRASE;
        life.say(group, 'song', { power: 0.5, strength: 0.6 });
      }
      return true;
    },
    end() {},
  };
}
