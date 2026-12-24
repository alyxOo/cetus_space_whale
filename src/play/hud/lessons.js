// Lessons, one at a time, and each only until it is learned.
import { store } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { at, writeWithKeys } from '../page/elements.js';
import { state } from '../state.js';

const SHOWS = 22; // seconds until a lesson that nobody follows steps back
const RESTS = 45; // and until it may come again
const GLAD = 0.9; // a learned one still shines for so long
const BETWEEN = 0.5; // a short pause before the next one

/** isBusy(): something else stands where the lessons are shown */
export function createLessons({ announce, isBusy }) {
  const lesson = at('lesson');
  const known = new Set(store.get('lessons') ?? []);
  const queue = [];
  const resting = {}; // id -> when it may come again
  const current = { id: null, left: 0, done: false, device: '' };
  let time = 0;

  function write() {
    const lines = texts.lessons[current.id];
    current.device = document.body.dataset.device;
    writeWithKeys(lesson, lines.any ?? lines[current.device] ?? lines.keys);
  }
  function stepBack() {
    if (!current.done) resting[current.id] = time + RESTS;
    Object.assign(current, { id: null, left: BETWEEN });
    lesson.classList.add('away');
  }
  function begin(id) {
    Object.assign(current, { id, left: SHOWS, done: false });
    lesson.classList.remove('done');
    write();
    lesson.classList.remove('away');
    announce(lesson.textContent);
  }
  return {
    /** may be called again and again while the moment lasts */
    teach(id) {
      if (known.has(id) || queue.includes(id) || current.id === id || time < (resting[id] ?? 0) || !texts.lessons[id]) return;
      queue.push(id);
    },
    learned(id) {
      if (!known.has(id)) {
        known.add(id);
        store.set('lessons', [...known]);
      }
      const i = queue.indexOf(id);
      if (i >= 0) queue.splice(i, 1);
      if (current.id !== id || current.done) return;
      Object.assign(current, { done: true, left: GLAD });
      lesson.classList.add('done');
    },
    update(dt) {
      time += dt;
      if (current.id && current.device !== document.body.dataset.device && !current.done) write();
      current.left -= dt;
      if (current.id) {
        if (current.left <= 0 || state.alone) stepBack();
      } else if (current.left <= 0 && !state.auto && !isBusy() && queue.length) begin(queue.shift());
    },
  };
}
