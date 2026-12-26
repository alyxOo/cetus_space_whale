// What a newcomer should try next. The display shows one lesson at a time, and never again what was learned.
import { state } from '../state.js';

const HUNGRY = 40; // percent. With less of a song it is worth learning how to eat
const SMELLS = 700; // units to the middle of a swarm
const LOW = 0.16; // radii above the ground of a world. So close it is worth learning what one can do with it
const HEARS = 420; // units. A geyser this close hears your song
const ROLLS = 0.5; // how much it rolls about on the ground, see flight.touch
const STAR = { rings: 0.7, loop: 0.9 }; // radii: so high above a star it is worth learning that it rings, and so far from a loop of fire what that does

/** voice: see voice.js, company: see play/company.js */
export function createLessons({ world, flight, swarms, hud, voice, company }) {
  /** food that is close, and how you eat it */
  function findFood() {
    const { position, spec } = flight.animal;
    const swarm = state.song < HUNGRY && swarms.nearest(position, SMELLS);
    return swarm && { way: spec.feeding, food: swarm.food.kind };
  }
  /** the world right below you, if it is awake */
  function ground() {
    const { near, altitude } = flight;
    return near?.wake >= 1 && altitude < near.radius * LOW ? near : null;
  }
  /** does it let you in right here? Over an island or a puddle nobody dives. In the clouds of a giant the floor lies far below */
  function isOpen({ deep, ice, floor }) {
    const { position, length } = flight.animal;
    return deep > 0 && !ice && -floor(position) > length;
  }
  /** the star that you are close to, if it is awake */
  const star = () => (flight.near?.loops && flight.near.wake >= 1 ? flight.near : null);
  const isOver = (body) => !!body && flight.altitude < body.radius * STAR.rings;
  const hasLoop = (body) => body?.loops.closest(flight.animal.position)?.far < body?.radius * STAR.loop;
  const hasGeyser = () =>
    world.vents.list.some(({ kind, place, power }) => kind === 'geyser' && power < 0.1 && place.distanceTo(flight.animal.position) < HEARS);
  /** what you have tried with a world */
  function notice() {
    const { sea, touch } = flight;
    if (sea?.ice) hud.learned('ram');
    else if (sea) hud.learned('dive');
    if (touch.rub > ROLLS) hud.learned('rub');
    if (voice.sounds && isOver(star())) hud.learned('ring');
  }
  /** the lessons in their order, and when it is time for each of them. Some also tell what they are about */
  const lessons = {
    steer: () => state.seconds > 1,
    fast: () => state.seconds > 9,
    look: () => state.seconds > 24,
    feed: findFood,
    sing: () => !!voice.hearing && state.song > 30,
    dive: () => !!ground() && isOpen(ground()) && !flight.sea,
    ram: () => !!ground()?.ice && !flight.sea,
    ride: () => !!ground() && hasGeyser() && !flight.sea,
    hoop: () => hasLoop(star()),
    ring: () => isOver(star()),
    rub: () => flight.touch.strength > 0.3,
    help: () => company.isReady,
    call: () => state.seconds > 45,
    roll: () => state.seconds > 70,
    autopilot: () => state.seconds > 110,
  };
  const names = Object.keys(lessons);
  return {
    step() {
      if (state.alone) return;
      notice();
      for (const name of names) {
        const now = lessons[name]();
        if (now) hud.teach(name, now === true ? null : now);
      }
    },
  };
}
