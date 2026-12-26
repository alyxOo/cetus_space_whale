// Humpbacks sing along: rings of their song run to the sleeping world together with yours, it wakes sooner and takes less of your song. They also begin without you,
// but the rest of it they leave to you. Where no world sleeps they sing to the ground below, it lights up, and geysers answer.
import { acos, asin, clamp, cos, sin, v3 } from '../../core/math.js';

const RINGS = 0.5; // seconds from one ring to the next, whoever sends it
/** how large one gets for a humpback, how long you see it, units a second that it is faster than you, and its light */
const RING = { grows: 30, seconds: 2.8, speed: 230, power: 1.6 };
const PHRASE = 6.5; // seconds from one voice to the next
const BEGINS = 0.5; // this much of a world they wake without you, and no more
const HORIZON = 0.96; // a ring flies where your nose points, but no higher than this share of the way up to the horizon of the world
/** They sing to the ground if it is no more than so many radii below. every: seconds until it hears them again, strength: compared with your voice, count: so many
 * plants answer */
const GROUND = { high: 0.5, every: 1.1, strength: 0.8, count: 4 };

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createSinging({ world, life, effects, audio, flight, tints }, { chorus, alone }) {
  const way = v3();
  const down = v3();
  /** the world right below you, if it is awake and has a ground that can light up */
  function ground() {
    const { near, altitude, sea } = flight;
    return near?.wake >= 1 && near.kind !== 'star' && !sea && altitude < near.radius * GROUND.high ? near : null;
  }
  /** Where a ring flies: ahead of you and down to that world, so that you see it. Straight to its middle it would drop out of the picture. Written to `way` */
  function aim({ position, radius }) {
    const { animal } = flight;
    const far = down.subVectors(position, animal.position).length();
    down.divideScalar(far);
    const angle = acos(clamp(animal.forward.dot(down), -1, 1));
    const most = asin(clamp(radius / far, 0, 1)) * HORIZON;
    if (angle <= most) return way.copy(animal.forward);
    // aside from the way down, toward where the nose points
    way.copy(animal.forward).addScaledVector(down, -cos(angle));
    if (way.lengthSq() < 1e-4) return way.copy(down);
    return way.normalize().multiplyScalar(sin(most)).addScaledVector(down, cos(most));
  }
  function sendRing(helper, listener) {
    const { members } = helper.group;
    const { body } = members[helper.turn++ % members.length];
    const s = body.length / 12.6;
    const look = { width: 0.045, speed: flight.speed + RING.speed, power: RING.power };
    effects.ring(body.mouth, aim(listener), s, RING.grows * s, RING.seconds, tints.humpback, look);
  }
  return {
    use: ({ hearing }) => hearing ?? ground(),
    /** as soon as you sing they sing along */
    isAtOnce: ({ singing }) => singing,
    /** and by themselves they begin what you go on with */
    isTime: ({ hearing }) => !hearing || hearing.wake < BEGINS,
    begin(helper, listener, isAsked) {
      Object.assign(helper, { ringIn: 0, sayIn: 0, echoIn: 0.5, turn: 0, isAsked });
    },
    step(dt, helper, now, { hearing, singing, give }) {
      const { group } = helper;
      const listener = hearing ?? ground();
      if (!listener) return false;
      if (hearing) now.chorus = chorus;
      if (singing) Object.assign(helper, { left: 1.2, isUsed: true });
      else if (hearing && (helper.isAsked || hearing.wake < BEGINS)) give(alone * dt);
      if (helper.withYou !== singing) Object.assign(helper, { withYou: singing, news: { world: hearing?.name ?? null, withYou: singing } });
      if ((helper.ringIn -= dt) <= 0) {
        helper.ringIn = RINGS;
        sendRing(helper, listener);
      }
      if (!hearing && (helper.echoIn -= dt) <= 0) {
        helper.echoIn = GROUND.every;
        const { body } = group.members[helper.turn % group.members.length];
        const { strength, count } = GROUND;
        audio.chimes(world.echo(body.position, { strength, count, ear: flight.animal.position }));
      }
      for (const member of group.members) member.sounding = 1; // they shine as whoever sings
      if ((helper.sayIn -= dt) <= 0) {
        helper.sayIn = PHRASE;
        life.say(group, 'song', { power: 0.5, strength: 0.6 });
      }
      return true;
    },
    end(helper) {
      helper.withYou = null;
    },
  };
}
