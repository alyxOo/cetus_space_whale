// What you see while you swim, put together from the parts in hud/. It only reads the game.
// Everything that happens on the page while swimming is drawn here, except the ring under a finger or a click (input/fingers.js).
import { at, createLabel, fillTexts, restart, setClass } from './page/elements.js';
import { here } from './page/voyage.js';
import { createCompany } from './hud/company.js';
import { createHover } from './hud/hover.js';
import { createLessons } from './hud/lessons.js';
import { createTalk, createTarget } from './hud/markers.js';
import { createMode } from './hud/mode.js';
import { createArrival, createNews } from './hud/news.js';
import { createSong } from './hud/song.js';
import { createTally } from './hud/tally.js';

/**
 * What the rules tell the display in every frame. x and y run from -1 to 1 on the screen, y up. With `behind` they only give the direction to turn to
 * @typedef {object} View
 * @property {number} song percent
 * @property {number} songNeeded percent for the world that listens or comes next, 0 for none
 * @property {string} [sleeper] the name of that world
 * @property {'closed' | 'open' | 'full' | 'straining'} mouth
 * @property {boolean} singing
 * @property {{ name: string, wake: number } | null} hearing the world that is being woken
 * @property {{ name: string, species: string, help?: { words: string, state: 'on' | 'ready' | 'rests' } }[]} companions help: what they do for you
 * @property {{ name: string, distance: number, x: number, y: number, behind: boolean, picked?: boolean, isFound?: boolean } | null} target distance in units. isFound:
 *   others have just found it for you
 * @property {{ name: string, trust: number, x: number, y: number } | null} talk an animal that would hear you
 * @property {boolean} [isYours] the player has taken the camera from the film
 * @property {import('three').Vector3} [position] of the player, for the chart and the hints in the logbook
 * @property {import('three').Vector3} [forward]
 */

export function createHud() {
  fillTexts();
  const hud = at('hud');
  const announce = createLabel(at('live')); // for screen readers
  const flashLight = at('flash');
  const mode = createMode();
  const tally = createTally();
  const song = createSong();
  const target = createTarget();
  const talk = createTalk();
  const company = createCompany();
  const arrival = createArrival(announce);
  const news = createNews(announce, () => arrival.isShown && document.body.dataset.device === 'touch'); // for fingers they stand at the top as well
  const lessons = createLessons({ announce, isBusy: () => arrival.isShown });
  let time = 0;
  /** whatever it still wanted to say belongs to where you were */
  function forget() {
    arrival.forget();
    news.forget();
    lessons.forget();
  }

  return {
    /** the big name of a place, for which lessons and markers step aside */
    arrive: arrival.show,
    /** one line of news. They queue up */
    say: news.say,
    /** a line of the story, see data/texts/story.js */
    tell: news.tell,
    /** something is on the screen to read: the big name of a place or a line of news. Whatever is less important waits for the end of it */
    get isTelling() {
      return arrival.isShown || !at('news').classList.contains('away');
    },
    /** may be called in every frame while the moment lasts, see hud/lessons.js */
    teach: lessons.teach,
    /** remembered for good */
    learned: lessons.learned,
    /** the name of what lies under the mouse: { name, x, y } with x and y from 0 to 1, or null */
    hover: createHover(),
    /** a short light at the edge of the picture: food, gate, wake or friend */
    flash(kind) {
      if (kind === 'food') return song.gulp();
      if (kind === 'friend') talk.rejoice();
      flashLight.className = '';
      restart(flashLight, kind);
    },
    forget,
    show(on) {
      setClass(hud, 'away', !on);
      hud.inert = !on; // nobody presses what cannot be seen
      if (!on) forget();
    },
    /** every frame while playing @param {number} dt @param {View} view */
    update(dt, view) {
      time += dt;
      here.position = view.position ?? null;
      here.forward = view.forward ?? null;
      mode.update(dt, view);
      tally.update(dt);
      song.update(dt, view, time);
      target.update(dt, view.target);
      talk.update(dt, view.talk);
      company.update(view.companions);
      news.update(dt);
      lessons.update(dt);
      arrival.update(dt);
      setClass(hud, 'naming', arrival.isShown);
    },
  };
}
