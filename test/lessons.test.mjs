// Every lesson on the display has a moment in which it comes, and something that ends it for good.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { store } from '../src/core/store.js';
import { texts } from '../src/data/texts.js';
import { createLessons } from '../src/play/hud/lessons.js';
import { state } from '../src/play/state.js';

const folder = path.join(import.meta.dirname, '../src/play');
const code = fs
  .readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.js') && !file.startsWith('hud')) // the display itself only passes them on
  .map((file) => fs.readFileSync(path.join(folder, file), 'utf8'))
  .join('\n');

test('every lesson is taught at some moment, and learned by doing it', () => {
  for (const id of Object.keys(texts.lessons)) {
    assert.match(code, new RegExp(`teach\\('${id}'|^    ${id}: `, 'm'), `nobody teaches ${id}`); // most of them stand in the table of rules/lessons.js
    assert.match(code, new RegExp(`learned\\('${id}'\\)`), `${id} would come again and again`);
  }
});

/** the line on the display, without a page */
function openDisplay() {
  const classes = new Set(['away']);
  const lesson = {
    textContent: '',
    replaceChildren: (...words) => (lesson.textContent = words.join('')),
    classList: { add: (name) => classes.add(name), remove: (name) => classes.delete(name) },
  };
  globalThis.document = /** @type {any} */ ({ body: { dataset: { device: 'touch' } }, getElementById: () => lesson });
  const lessons = createLessons({ announce() {}, isBusy: () => false });
  const shows = () => (classes.has('away') ? '' : lesson.textContent);
  const wait = (seconds) => {
    for (let i = 0; i < seconds * 10; i++) lessons.update(0.1);
  };
  return { lessons, shows, wait };
}

test('what the autopilot does teaches nobody anything, what you do yourself does', () => {
  const { lessons, shows, wait } = openDisplay();
  state.auto = true;
  for (const id of ['call', 'sing', 'roll', 'feed', 'talk']) lessons.learned(id);
  lessons.learned('look'); // the camera is turned by hand, also while it swims by itself
  assert.deepEqual(store.get('lessons'), ['look']);
  state.auto = false;
  for (const id of ['look', 'call']) lessons.teach(id);
  wait(1);
  assert.equal(shows(), 'Tap Sing to call');
  lessons.learned('call');
  wait(2);
  assert.equal(shows(), '');
  lessons.teach('call');
  wait(2);
  assert.equal(shows(), '', 'never again');
});
