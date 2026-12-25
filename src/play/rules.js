// What it all leads to: a song that wakes worlds, places to find, animals to win as friends, and the finale.
// Each of them has a file of its own in rules/. Here they are put together, and the voyage is saved now and then.
import { min } from '../core/math.js';
import { createArrivals } from './rules/arrivals.js';
import { createChildhood } from './rules/childhood.js';
import { createCourse } from './rules/course.js';
import { createDisplay } from './rules/display.js';
import { watchFriendships } from './rules/friendships.js';
import { createLessons } from './rules/lessons.js';
import { createProgress } from './rules/progress.js';
import { createVoice } from './rules/voice.js';
import { createWaking } from './rules/waking.js';
import { saveVoyage, state } from './state.js';

const SAVES = 20; // seconds between two saves
const OWED = 9; // seconds until a finale that never came, because the page was closed right before it or a save file has brought the last world

/** onWake(world): one has just woken up. onFinale(): the story is complete */
export function createRules({
  world,
  phenomena,
  flight,
  swarms,
  feeding,
  effects,
  audio,
  life,
  hud,
  view,
  constellation,
  pointing,
  onWake,
  onFinale,
}) {
  const progress = createProgress({ world, onFinale });
  const waking = createWaking({ world, flight, effects, audio, life, hud, view, constellation, progress, onWake });
  const voice = createVoice({ world, flight, feeding, effects, audio, life, hud, onAwake: waking.wakeUp });
  const course = createCourse({ flight, progress });
  const arrivals = createArrivals({ flight, phenomena, audio, hud, progress, course });
  const lessons = createLessons({ flight, swarms, hud, voice });
  const display = createDisplay({ world, flight, feeding, life, hud, view, pointing, course, voice });
  watchFriendships({ life, hud, audio });
  const childhood = createChildhood({ flight, life, hud });
  let saveIn = SAVES;

  return {
    wakeUp: waking.wakeUp,
    call: voice.call,
    silence: voice.silence,
    /** marks something to go to, see course.js */
    mark: course.mark,
    get marked() {
      return course.marked;
    },
    display: display.update,
    /** how many worlds of the story are done */
    progress: progress.count,
    /** the sleeping world that hears you, or null */
    get hearing() {
      return voice.hearing;
    },
    /** the song really sounds */
    get voice() {
      return voice.sounds;
    },
    /** the place to go to next, or null */
    get target() {
      return course.target;
    },
    /** you have eaten so many percent of a song */
    fill(percent) {
      const before = state.song;
      state.song = min(100, before + percent);
      state.krill = feeding.eaten;
      if (before < 100 && state.song >= 100) hud.flash('food');
      hud.learned('feed');
      const { uPulse } = flight.animal.uniforms;
      if (uPulse.value > 0.45) uPulse.value = 0; // light runs along the body
    },
    /** what you had done on this voyage when you left */
    restore() {
      waking.restore();
      childhood.restore();
      feeding.eaten = state.krill;
      progress.check(OWED);
    },
    /** isSinging: you want to sing, or the autopilot does */
    step(dt, isSinging) {
      state.seconds += dt;
      voice.step(dt, isSinging);
      arrivals.step();
      lessons.step();
      waking.step(dt);
      childhood.step(dt);
      if ((saveIn -= dt) < 0) {
        saveIn = SAVES;
        saveVoyage();
      }
      progress.step(dt);
    },
  };
}
