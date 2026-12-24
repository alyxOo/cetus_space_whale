// What a newcomer should try next. The display shows one lesson at a time, and never again what was learned.
import { state } from '../state.js';

const HUNGRY = 40; // percent. With less of a song it is worth learning how to eat
const SMELLS = 700; // units to the middle of a swarm

/** voice: see voice.js */
export function createLessons({ flight, swarms, hud, voice }) {
  /** food that is close, and how you eat it */
  function findFood() {
    const { position, spec } = flight.animal;
    const swarm = state.song < HUNGRY && swarms.nearest(position, SMELLS);
    return swarm && { way: spec.feeding, food: swarm.food.kind };
  }
  /** the lessons in their order, and when it is time for each of them. Some also tell what they are about */
  const lessons = {
    steer: () => state.seconds > 1,
    fast: () => state.seconds > 9,
    look: () => state.seconds > 24,
    feed: findFood,
    sing: () => !!voice.hearing && state.song > 30,
    call: () => state.seconds > 45,
    roll: () => state.seconds > 70,
    autopilot: () => state.seconds > 110,
  };
  const names = Object.keys(lessons);
  return {
    step() {
      if (state.alone) return;
      for (const name of names) {
        const now = lessons[name]();
        if (now) hud.teach(name, now === true ? null : now);
      }
    },
  };
}
