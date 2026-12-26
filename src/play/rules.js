// What it all leads to: a song that wakes worlds, places to find, animals to win as friends, and the finale.
// Each of them has a file of its own in rules/. Here they are put together, and the voyage is saved now and then.
import { min } from '../core/math.js';
import { createArrivals } from './rules/arrivals.js';
import { createChildhood } from './rules/childhood.js';
import { watchCompany } from './rules/company.js';
import { createCourse } from './rules/course.js';
import { createDisplay } from './rules/display.js';
import { watchFriendships } from './rules/friendships.js';
import { createLessons } from './rules/lessons.js';
import { createProgress } from './rules/progress.js';
import { createSunlight } from './rules/sunlight.js';
import { createVoice } from './rules/voice.js';
import { createWaking } from './rules/waking.js';
import { saveVoyage, state } from './state.js';

const SAVES = 20; // seconds between two saves
const LATE = 12; // seconds of swimming until the finale, if the last thing was done at an earlier visit or on another device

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
  company,
  onWake,
  onFinale,
}) {
  const progress = createProgress({ world, onFinale });
  const waking = createWaking({ world, flight, effects, audio, life, hud, view, constellation, progress, onWake });
  const voice = createVoice({ world, flight, feeding, effects, audio, life, hud, company, onAwake: waking.wakeUp });
  const course = createCourse({ flight, progress, pointing, phenomena });
  const arrivals = createArrivals({ flight, phenomena, audio, hud, progress, course });
  const lessons = createLessons({ world, flight, swarms, hud, voice });
  const display = createDisplay({ world, flight, feeding, life, hud, view, pointing, course, voice, company });
  watchFriendships({ life, hud, audio });
  const helpers = watchCompany({ world, life, company, hud });
  const childhood = createChildhood({ flight, life, hud });
  let saveIn = SAVES;
  /** the song gets fuller by so many percent, from food or from light */
  function addToSong(percent) {
    const before = state.song;
    state.song = min(100, before + percent);
    if (before < 100 && state.song >= 100) hud.flash('food');
  }
  const sunlight = createSunlight({ world, phenomena, flight, effects, audio, hud, view, fill: addToSong });
  /** what those who swim with you have to know, see company.js */
  const news = {
    get hearing() {
      return voice.hearing;
    },
    get singing() {
      return voice.sounds;
    },
    give: voice.receive,
  };

  return {
    news,
    wakeUp: waking.wakeUp,
    call: voice.call,
    silence: voice.silence,
    /** marks something to go to, see course.js */
    mark: course.mark,
    get marked() {
      return course.marked;
    },
    /** you are somewhere else all of a sudden: out of a wormhole, or back at the beginning */
    jump: course.jump,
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
      addToSong(percent);
      state.krill = feeding.eaten;
      hud.learned('feed');
      const { uPulse } = flight.animal.uniforms;
      if (uPulse.value > 0.45) uPulse.value = 0; // light runs along the body
    },
    /** what you had done on this voyage when you left */
    restore() {
      waking.restore();
      childhood.restore();
      feeding.eaten = state.krill;
      progress.check(LATE);
    },
    /** isSinging: you want to sing, or the autopilot does */
    step(dt, isSinging) {
      state.seconds += dt;
      voice.step(dt, isSinging);
      arrivals.step();
      lessons.step();
      helpers.step();
      waking.step(dt);
      childhood.step(dt);
      sunlight.step();
      if ((saveIn -= dt) < 0) {
        saveIn = SAVES;
        saveVoyage();
      }
      progress.step(dt);
    },
  };
}
