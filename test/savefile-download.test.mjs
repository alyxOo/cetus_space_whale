// Browsers that cannot keep one file up to date: downloads that come by themselves at a good moment, text where not even that works, and what the row says.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { prefs, savePrefs, store } from '../src/core/store.js';
import { texts } from '../src/data/texts.js';
import { unpack } from '../src/play/savefile/format.js';
import { noteMeeting, state } from '../src/play/state.js';
import { begin, createFile, end, openPage, problem, swim, wait, wake } from './savefile-browser.mjs';

const words = texts.save;
beforeEach(begin);
afterEach(end);

test('after a world woke the next pause downloads a file', async () => {
  const { page, saving } = openPage();
  await saving.turn(true);
  assert.equal(prefs.saveFile, true);
  assert.deepEqual(page.downloads, [], 'a new player has nothing to keep yet');
  state.mode = 'play';
  swim();
  wake();
  await wait(300);
  assert.deepEqual(page.downloads, [], 'not while swimming');
  state.mode = 'paused';
  saving.moment();
  assert.equal(page.downloads.length, 1);
  assert.equal(page.downloads[0].name, 'cetus-space-whale-save.json');
  assert.equal(page.downloads[0].blob.type, 'application/json');
  assert.deepEqual(unpack(await page.downloads[0].blob.text()).entries['voyage-cetus'].awake, ['mira']);
});

test('a pause without anything new downloads nothing', async () => {
  const { page, saving } = openPage();
  await saving.turn(true);
  wake();
  saving.moment();
  assert.equal(page.downloads.length, 1);
  await wait(600);
  swim(600, 900);
  saving.moment();
  assert.equal(page.downloads.length, 1, 'time and krill alone are not worth a file');
  noteMeeting('narwhal');
  saving.moment();
  assert.equal(page.downloads.length, 2, 'a new animal is');
});

test('there are two minutes between two files, and nothing is forgotten meanwhile', async () => {
  const { page, saving } = openPage();
  await saving.turn(true);
  wake('mira');
  saving.moment();
  await wait(119);
  wake('menkar');
  saving.moment();
  assert.equal(page.downloads.length, 1);
  await wait(2);
  saving.moment();
  assert.equal(page.downloads.length, 2);
  assert.deepEqual(unpack(await page.downloads[1].blob.text()).entries['voyage-cetus'].awake, ['mira', 'menkar']);
});

test('switching it on with progress downloads the first file at once', async () => {
  wake();
  store.remove('download'); // that progress is older than the save file
  const { page, saving } = openPage();
  await saving.turn(true);
  assert.equal(page.downloads.length, 1);
  assert.ok(!('prefs' in JSON.parse(await page.downloads[0].blob.text()).entries), 'nobody has changed a setting but the switch itself');
  saving.moment();
  await wait(300);
  saving.moment();
  assert.equal(page.downloads.length, 1);
});

test('what was not downloaded before the page closed is still owed at the next visit', async () => {
  const first = openPage();
  await first.saving.turn(true);
  wake('mira');
  first.saving.moment();
  await wait(30);
  wake('menkar');
  first.saving.moment();
  assert.equal(first.page.downloads.length, 1);
  const second = openPage(); // the page is opened again
  assert.equal(prefs.saveFile, true);
  await wait(300);
  second.saving.moment();
  assert.equal(second.page.downloads.length, 1);
});

test('the button downloads whenever it is pressed', async () => {
  const { page, saving } = openPage();
  saving.download();
  swim();
  saving.download();
  assert.equal(page.downloads.length, 2);
  assert.equal(prefs.saveFile, false);
  assert.equal(saving.note, words.saved);
  assert.equal(unpack(await page.downloads[1].blob.text()).entries['voyage-cetus'].seconds, 5);
  await saving.turn(true);
  prefs.invert = true;
  savePrefs();
  wake();
  saving.download();
  await wait(300);
  saving.moment();
  assert.equal(page.downloads.length, 3, 'a file that was just fetched by hand does not come again by itself');
  const { prefs: kept } = JSON.parse(await page.downloads[2].blob.text()).entries;
  assert.equal(kept.invert, true);
  assert.ok(!('saveFile' in kept), 'the switch belongs to this browser and not into a file');
});

test('a damaged note about the last download does not keep the next file away', async () => {
  const { page, saving } = openPage();
  await saving.turn(true);
  for (const odd of [{ owed: true }, 7, 'x', []]) {
    store.set('download', odd);
    page.downloads.length = 0;
    wake(['mira', 'menkar', 'diphda', 'tauCeti'].find((id) => !state.awake.has(id)));
    saving.moment();
    assert.equal(page.downloads.length, 1, JSON.stringify(odd));
  }
});

test('in a frame that forbids files it stays off, says so and offers the text', async () => {
  const { page, saving } = openPage({ frame: 'sandboxed' });
  wake();
  await saving.turn(true);
  assert.equal(prefs.saveFile, false);
  assert.deepEqual(page.downloads, []);
  assert.equal(saving.note, words.cannot);
  assert.deepEqual(unpack(saving.text).entries['voyage-cetus'].awake, ['mira']);
  assert.ok(!saving.text.includes('\n'), 'one line is easier to copy');
  saving.download();
  assert.equal(saving.note, words.cannot);
});

test('if the browser cannot make a file at all it goes back to off', async () => {
  const { saving } = openPage({ blobs: false });
  wake();
  await saving.turn(true);
  assert.equal(prefs.saveFile, false);
  assert.equal(saving.note, words.cannot);
  assert.ok(saving.text);
});

test('an app around the page writes the file itself, and if it cannot there is the text', async () => {
  const files = [];
  let works = true;
  const app = { save: (name, text) => works && !!files.push({ name, text }) };
  const { page, saving } = openPage({ app, picker: () => createFile() });
  assert.equal(saving.couldReplace, false, 'it never replaces a file');
  wake();
  await saving.turn(true);
  assert.deepEqual(page.asked, [], 'nobody has to choose a place, even if the web view could ask for one');
  assert.deepEqual(page.downloads, [], 'the page itself downloads nothing');
  assert.equal(files.length, 1);
  assert.equal(files[0].name, 'cetus-space-whale-save.json');
  assert.deepEqual(unpack(files[0].text).entries['voyage-cetus'].awake, ['mira']);
  assert.equal(saving.note, words.saved);
  works = false;
  saving.download();
  assert.equal(saving.note, words.cannot);
  assert.ok(saving.text);
});

test('an app that has too many files of the same name gets one with the time in it', async () => {
  const files = [];
  // as Android does it: numbers up to 32, and then it refuses
  const app = { save: (name, text) => files.filter((file) => file.name === name).length < 33 && !!files.push({ name, text }) };
  const { saving } = openPage({ app });
  for (let i = 0; i < 40; i++) {
    await wait(1);
    saving.download();
    assert.equal(saving.note, words.saved, `file ${i + 1}`);
  }
  const names = files.map(({ name }) => name).filter((name) => name !== 'cetus-space-whale-save.json');
  assert.equal(new Set(names).size, 7);
  for (const name of names) assert.match(name, /^cetus-space-whale-save-2026-12-24T\d{6}\.json$/);
});

test('a place for one file helps where downloads have failed', async () => {
  const file = createFile();
  let place = null;
  const { saving } = openPage({
    blobs: false,
    picker() {
      if (!place) throw problem('SecurityError');
      return place;
    },
  });
  wake();
  await saving.turn(true);
  assert.equal(saving.isStuck, true);
  place = file;
  await saving.turn(true);
  assert.deepEqual([saving.isStuck, saving.isOn, saving.text], [false, true, null]);
  assert.equal(saving.note, words.inFile(file.name));
});

test('in the frame of another page nobody knows, so the text is offered beside the file', async () => {
  const { page, saving } = openPage({ frame: 'foreign' });
  assert.equal(saving.text, null);
  wake();
  await saving.turn(true);
  assert.equal(page.downloads.length, 1);
  assert.equal(prefs.saveFile, true);
  assert.equal(saving.note, words.unsure);
  assert.ok(saving.text);
});

test('on a page of its own there is no text to copy', async () => {
  const { saving } = openPage();
  wake();
  saving.download();
  assert.equal(saving.text, null);
});

test('the row says in every state what happens', async () => {
  const file = createFile('whale.json');
  let { saving } = openPage({ picker: () => file });
  assert.equal(saving.note, words.forgets, 'there is no localStorage in this test');
  globalThis.localStorage = { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} };
  assert.equal(saving.note, words.off);
  delete globalThis.localStorage;
  await saving.turn(true);
  assert.equal(saving.note, words.inFile('whale.json'));
  await saving.turn(false);
  assert.equal(saving.note, words.forgets);
  ({ saving } = openPage());
  await saving.turn(true);
  assert.equal(saving.note, words.inDownloads);
  saving.download();
  assert.equal(saving.news, words.saved);
  saving.hush();
  assert.equal(saving.news, '');
  assert.equal(saving.note, words.inDownloads);
});
