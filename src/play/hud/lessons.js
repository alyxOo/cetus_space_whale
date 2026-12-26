// Lessons, one at a time, and each only until it is learned.
import { prefs, store } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { at, writeOnPlate } from '../page/elements.js';
import { state } from '../state.js';

const SHOWS = 22; // seconds until a lesson that nobody follows steps back
const RESTS = 45; // and until it may come again
const GLAD = 0.9; // a learned one still shines for so long
const BETWEEN = 0.5; // a short pause before the next one
const FRESH = 12; // seconds. A lesson that nobody has asked for since then has missed its moment
const BY_ITSELF = ['feed', 'sing', 'call', 'roll', 'talk', 'ride', 'help', 'ring', 'hoop']; // the autopilot does these as well, and nobody learns anything from that

/** isBusy(): something else stands where the lessons are shown */
export function createLessons({ announce, isBusy }) {
  const lesson = at('lesson');
  const known = new Set();
  const queue = [];
  const resting = {}; // id -> when it may come again
  const current = { id: null, about: null, left: 0, done: false, hands: '' };
  let time = 0;
  let whose = state.species; // the animal that they are for
  function know(id) {
    known.add(id);
    const i = queue.findIndex((next) => next.id === id);
    if (i >= 0) queue.splice(i, 1);
  }
  const remember = (ids) => Array.isArray(ids) && ids.forEach(know);
  remember(store.get('lessons'));
  // a save file brings those that were learned on another device, and another tab may be open
  store.watch((key, now) => key === 'lessons' && remember(now));
  store.watchOthers((key) => key === 'lessons' && remember(store.get(key)));
  /** what the words depend on: the device, and whether up and down are flipped */
  const readHands = () => `${document.body.dataset.device} ${prefs.invert}`;

  function write() {
    const { id, about } = current;
    const lines = texts.lessons[id];
    const line = about ? lines[about.way](about.food) : (lines.any ?? lines[document.body.dataset.device] ?? lines.keys);
    writeOnPlate(lesson, typeof line === 'function' ? line(prefs.invert) : line);
    at('news').style.setProperty('--lesson', `${lesson.offsetHeight}px`); // on a phone they stand below it
    current.hands = readHands();
  }
  function stepBack() {
    if (!current.done) resting[current.id] = time + RESTS;
    Object.assign(current, { id: null, left: BETWEEN });
    lesson.classList.add('away');
  }
  function begin({ id, about }) {
    Object.assign(current, { id, about, left: SHOWS, done: false });
    lesson.classList.remove('done');
    write();
    lesson.classList.remove('away');
    announce(lesson.textContent);
  }
  /** the moments that they were about are over */
  function forget() {
    queue.length = 0;
    Object.assign(current, { id: null, left: 0 });
    lesson.classList.add('away');
  }
  return {
    /**
     * May be called again and again while the moment lasts
     * @param {string} id  a key of texts.lessons
     * @param {{ way: string, food: string } | null} [about]  what is there to eat, and how the animal does it
     */
    teach(id, about = null) {
      const waiting = queue.find((next) => next.id === id);
      if (waiting) return void Object.assign(waiting, { about, at: time });
      if (current.id === id && !current.done && about && about.food !== current.about?.food) {
        current.about = about; // it has swum on to something else
        write();
      }
      if (known.has(id) || current.id === id || time < (resting[id] ?? 0) || !texts.lessons[id]) return;
      queue.push({ id, about, at: time });
    },
    learned(id) {
      if (state.alone && BY_ITSELF.includes(id)) return;
      if (!known.has(id)) {
        know(id);
        store.set('lessons', [...known]);
      }
      if (current.id !== id || current.done) return;
      Object.assign(current, { done: true, left: GLAD });
      lesson.classList.add('done');
    },
    forget,
    update(dt) {
      time += dt;
      // another animal eats in another way, and others listen to it
      if (whose !== state.species) forget();
      whose = state.species;
      if (current.id && current.hands !== readHands() && !current.done) write();
      current.left -= dt;
      if (current.id) {
        if (current.left <= 0 || state.alone) stepBack();
      } else if (current.left <= 0 && !state.auto && !isBusy()) {
        while (queue.length && queue[0].at < time - FRESH) queue.shift();
        if (queue.length) begin(queue.shift());
      }
    },
  };
}
