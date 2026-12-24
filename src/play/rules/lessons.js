// What a newcomer should try next. The display shows one lesson at a time, and never again what was learned.
import { state } from '../state.js';

/** voice: see voice.js */
export function createLessons({ flight, krill, hud, voice }) {
  /** the lessons in their order, and when it is time for each of them */
  const lessons = {
    steer: () => state.seconds > 1,
    fast: () => state.seconds > 9,
    look: () => state.seconds > 24,
    feed: () => state.song < 40 && krill.nearest(flight.animal.position, 700),
    sing: () => voice.hearing && state.song > 30,
    call: () => state.seconds > 45,
    roll: () => state.seconds > 70,
    autopilot: () => state.seconds > 110,
  };
  const names = Object.keys(lessons);
  return {
    step() {
      if (state.alone) return;
      for (const name of names) if (lessons[name]()) hud.teach(name);
    },
  };
}
