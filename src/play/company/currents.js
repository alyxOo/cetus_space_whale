// Hammerheads find their way through the open sea along the field of the planet. Out in open space they swim ahead of you and know where the currents run: a push
// at first, and then you are clearly faster. Your call asks for another push.
import { damp, max, v3 } from '../../core/math.js';

const OPEN = { from: 1200, to: 800 }; // units of free space around you: from here on it is a journey, and with less than this it is over
const RISES = 1.1; // how quickly the current takes you along, per second
const RINGS = 0.5; // seconds from one ring of light to the next, whoever sends it

/** @param {import('./tools.js').Tools} tools @param {import('../../data/helps.js').Help} help */
export function createCurrents({ flight, life, effects, audio, tints }, { stream, push }) {
  const at = v3();
  const isOut = (room) => flight.room > room && !flight.sea;
  function pushOn(helper) {
    flight.boost = max(flight.boost, push);
    audio.lift();
    const { animal, speed } = flight;
    const { view } = animal.spec;
    for (const k of [0, 1, 2]) {
      const ring = { width: 0.05, speed: speed + 60 * view, power: 1.2 - 0.3 * k };
      effects.ring(animal.position, animal.forward, 4 * view, (14 + 9 * k) * view, 1.1 + 0.2 * k, tints.hammerhead, ring);
    }
    helper.isUsed = true;
  }
  return {
    use: () => (isOut(OPEN.to) ? flight.near : null),
    /** by themselves on every real journey */
    isAtOnce: () => isOut(OPEN.from),
    isTime: () => false,
    begin(helper, use, isAsked) {
      Object.assign(helper, { strength: 0, ringIn: 0, turn: 0, news: {} });
      life.lead(helper.group, true);
      life.say(helper.group, 'call', { strength: 0.5 });
      if (isAsked || helper.nextIn <= 0) pushOn(helper); // what begins again after a moment is still the same journey
    },
    /** you call in the middle of it */
    again: pushOn,
    step(dt, helper, now) {
      const { group } = helper;
      const isStill = isOut(OPEN.to);
      helper.strength = damp(helper.strength, isStill ? 1 : 0, RISES, dt);
      now.stream = stream * helper.strength;
      if (isStill) Object.assign(helper, { left: 1.5, isUsed: helper.isUsed || helper.strength > 0.8 });
      if ((helper.ringIn -= dt) <= 0) {
        // a ring that flies along with you and falls back slowly, as if you swam through it
        helper.ringIn = RINGS;
        const { body } = group.members[helper.turn++ % group.members.length];
        const { view } = flight.animal.spec;
        at.copy(body.position);
        const ring = { width: 0.06, speed: flight.speed * 0.985, power: 0.7 * helper.strength };
        effects.ring(at, flight.animal.forward, 0.4 * body.length, body.length + 2 * view, 0.9, tints.hammerhead, ring);
      }
      return true;
    },
    end({ group }) {
      life.lead(group, false);
    },
  };
}
