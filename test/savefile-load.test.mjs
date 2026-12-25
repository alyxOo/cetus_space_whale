// Loading a save: what reaches the store, the logbook, the voyage in memory and the settings, and what stays as it was.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { store } from '../src/core/store.js';
import { texts } from '../src/data/texts.js';
import { LARGEST, pack } from '../src/play/savefile/format.js';
import { logbook, saveVoyage, state } from '../src/play/state.js';
import { begin, createFile, elsewhere, end, lastFile, openPage, problem, wait, wake } from './savefile-browser.mjs';

const words = texts.save;
beforeEach(begin);
afterEach(end);

test('a loaded save reaches the store, the logbook and the voyage in memory', async () => {
  const { page, saving } = openPage();
  await saving.load(new File([pack(elsewhere())], 'cetus-space-whale-save (3).json'));
  assert.deepEqual([...state.awake].sort(), ['diphda', 'menkar']);
  assert.deepEqual([state.krill, state.seconds], [900, 1200]);
  assert.deepEqual(logbook.animals, { orca: 3, dolphin: 5 });
  assert.deepEqual(store.get('voyage-cetus').awake, ['menkar', 'diphda']);
  assert.deepEqual(store.get('last'), elsewhere().last);
  assert.equal(page.restored, 1);
  assert.equal(saving.note, words.loaded({ awake: 2, visited: 0, friends: 2 }));
});

test('what you did since the last save counts too when a file is loaded in a pause', async () => {
  const { saving } = openPage();
  state.mode = 'paused';
  wake('mira');
  state.krill = 77; // not saved yet
  state.awake.add('tauCeti');
  await saving.load(pack(elsewhere()));
  assert.deepEqual([...state.awake].sort(), ['diphda', 'menkar', 'mira', 'tauCeti']);
  assert.deepEqual([...store.get('voyage-cetus').awake].sort(), ['diphda', 'menkar', 'mira', 'tauCeti']);
});

test('looking at a file on the title does not begin a voyage', async () => {
  const { saving } = openPage();
  await saving.load(pack({ logbook: { worlds: {}, animals: { orca: 1 }, phenomena: {} } }));
  assert.deepEqual(
    store.keys().filter((key) => key !== 'download'),
    ['logbook'],
  );
});

test('a file that is no save changes nothing and says so', async () => {
  const { page, saving } = openPage();
  wake();
  const before = JSON.stringify(store.keys().map((key) => store.get(key)));
  await saving.load('A letter to my grandmother');
  assert.equal(saving.note, words.foreign);
  await saving.load(pack(elsewhere()).slice(0, 500));
  assert.equal(saving.note, words.broken);
  await saving.load(new File(['\u0000\u0001\u0002'], 'photo.jpg'));
  assert.equal(saving.note, words.foreign);
  const huge = { size: LARGEST + 1, text: () => assert.fail('it must not even be read') };
  await saving.load(huge);
  assert.equal(saving.note, words.large);
  await saving.load({ size: 10, text: () => Promise.reject(problem('NotReadableError')) });
  assert.equal(saving.note, words.broken);
  assert.equal(JSON.stringify(store.keys().map((key) => store.get(key))), before);
  assert.equal(page.restored, 0);
});

test('settings only come from the file where nobody has chosen any here', async () => {
  const { page, saving } = openPage();
  store.set('prefs', { sound: true });
  await saving.load(pack(elsewhere()));
  assert.deepEqual(page.changed, [['calm', true]]);
});

test('lessons from the file stay learned, although the display writes a list of its own', async () => {
  const { saving } = openPage();
  await saving.load(pack(elsewhere()));
  store.set('lessons', ['call']); // as play/hud.js does
  assert.deepEqual([...store.get('lessons')].sort(), ['call', 'roll', 'steer']);
  store.remove('lessons');
  assert.equal(store.get('lessons'), null, 'forgetting them still works');
  store.set('lessons', ['call']);
  assert.deepEqual(store.get('lessons'), ['call']);
});

test('after loading, a new file is only owed if there is more here than in the loaded one', async () => {
  const { page, saving } = openPage();
  await saving.turn(true);
  await saving.load(pack(elsewhere()));
  await wait(300);
  saving.moment();
  assert.equal(page.downloads.length, 0);
  wake('mira');
  saving.download();
  await saving.load(pack({ ...elsewhere(), 'voyage-cetus': { ...elsewhere()['voyage-cetus'], awake: ['piCeti'] } }));
  await wait(300);
  saving.moment();
  assert.equal(page.downloads.length, 2);
});

test('a file that was just loaded does not come back as a download when it is switched on', async () => {
  const { page, saving } = openPage();
  await saving.load(pack(elsewhere()));
  await saving.turn(true);
  assert.deepEqual(page.downloads, []);
  assert.equal(saving.isOn, true);
});

test('a loaded save goes into the file that is kept up to date', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  await saving.load(pack(elsewhere()));
  await wait(0);
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['menkar', 'diphda']);
});

test('an old tab takes in what was done in another one, instead of writing over it', () => {
  const { page } = openPage();
  wake('mira');
  state.mode = 'paused';
  const evening = elsewhere()['voyage-cetus'];
  page.inOtherTab({ logbook: elsewhere().logbook, 'voyage-cetus': { ...evening, awake: ['mira', ...evening.awake] } });
  assert.deepEqual([...state.awake], ['mira', 'menkar', 'diphda']);
  assert.equal(logbook.animals.orca, 3);
  assert.ok(page.restored > 0, 'and its worlds wake here too');
  state.mode = 'play'; // the old tab goes on
  wake('tauCeti');
  assert.deepEqual(store.get('voyage-cetus').awake, ['mira', 'menkar', 'diphda', 'tauCeti']);
  assert.deepEqual(Object.keys(store.get('logbook').worlds).sort(), ['menkar', 'mira', 'tauCeti']);
});

test('while somebody swims nothing from another tab gets in between', () => {
  const { page } = openPage();
  state.mode = 'play';
  wake('mira');
  page.inOtherTab({ 'voyage-cetus': elsewhere()['voyage-cetus'], download: { at: 1, owed: false } });
  assert.deepEqual([...state.awake], ['mira']);
  assert.equal(page.restored, 0);
  saveVoyage();
  assert.deepEqual(store.get('voyage-cetus').awake, ['mira']);
});

test('odd things in the store never stop the game', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  for (const odd of [{}, { animals: { orca: 9 } }, { worlds: null }, [], 7, 'x', { awake: null }, { awake: 'all' }])
    for (const key of ['logbook', 'voyage-cetus', 'last', 'lessons', 'prefs']) {
      store.set(key, odd);
      await wait(1);
      await saving.load(pack(elsewhere()));
      saving.moment();
      await wait(1);
    }
});
