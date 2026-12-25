// One save file on the disk that is kept up to date: when it is written, and what happens if the browser or the disk says no.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { prefs } from '../src/core/store.js';
import { texts } from '../src/data/texts.js';
import { pack, unpack } from '../src/play/savefile/format.js';
import { noteExchange, resetVoyage, state } from '../src/play/state.js';
import {
  begin,
  createFile,
  elsewhere,
  end,
  lastFile,
  loseEverything,
  openPage,
  problem,
  settle,
  swim,
  wait,
  wake,
} from './savefile-browser.mjs';

const words = texts.save;
beforeEach(begin);
afterEach(end);

test('switching it on asks once for a place and writes at once', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  swim(30, 7);
  await saving.turn(true);
  await wait(0);
  assert.deepEqual(page.asked, ['cetus-space-whale-save.json']);
  assert.equal(prefs.saveFile, true);
  assert.equal(file.texts.length, 1);
  assert.deepEqual(lastFile(file)['voyage-cetus'], { awake: [], visited: [], krill: 7, seconds: 30, finished: false });
  assert.deepEqual(page.downloads, []);
});

test('while you swim it writes every 20 seconds and not more often', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  const first = file.texts.length;
  state.mode = 'play';
  swim();
  await wait(1);
  for (let i = 0; i < 17; i++) {
    swim(1);
    await wait(1);
  }
  assert.equal(file.texts.length, first, 'nothing in the first 18 seconds');
  await wait(3);
  assert.equal(file.texts.length, first + 1);
  assert.equal(lastFile(file)['voyage-cetus'].seconds, 22, 'and then it is the newest state');
  await wait(300);
  assert.equal(file.texts.length, first + 1, 'without a change there is nothing to write');
  swim();
  await wait(0);
  assert.equal(file.texts.length, first + 2, 'after a long rest it need not wait');
});

test('a world that wakes and a new friend are written at once', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  state.mode = 'play';
  swim();
  await wait(0);
  const first = file.texts.length;
  wake('mira');
  await wait(0);
  assert.equal(file.texts.length, first + 1);
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['mira']);
  for (let i = 0; i < 2; i++) noteExchange('orca');
  await wait(0);
  assert.equal(file.texts.length, first + 1, 'two answers do not make a friend yet');
  noteExchange('orca');
  await wait(0);
  assert.equal(file.texts.length, first + 2);
  assert.equal(lastFile(file).logbook.animals.orca, 3);
});

test('after an important write the 20 seconds begin anew', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  state.mode = 'play';
  swim(); // would be written after 20 seconds
  await wait(15);
  wake();
  await wait(0);
  const first = file.texts.length;
  swim();
  await wait(19);
  assert.equal(file.texts.length, first);
  await wait(2);
  assert.equal(file.texts.length, first + 1);
});

test('a pause is written at once, but only if something changed', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  const first = file.texts.length;
  swim();
  saving.moment();
  await wait(0);
  assert.equal(file.texts.length, first + 1);
  saving.moment();
  await wait(60);
  assert.equal(file.texts.length, first + 1);
});

test('a slow disk never gets two writes at the same time and ends up with the newest state', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  let open;
  file.gate = new Promise((go) => (open = go));
  wake('mira');
  await wait(0);
  wake('menkar');
  await wait(0);
  wake('diphda');
  await wait(0);
  open();
  file.gate = null;
  await settle();
  await wait(0);
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['mira', 'menkar', 'diphda']);
});

test('switched off it leaves the file alone', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  swim(); // this would be written in 20 seconds
  await saving.turn(false);
  const first = file.texts.length;
  const { shown } = page;
  wake();
  saving.moment();
  await wait(60);
  assert.equal(file.texts.length, first);
  assert.equal(page.shown, shown, 'and there is nothing to tell');
  assert.equal(prefs.saveFile, false);
  assert.deepEqual(page.downloads, []);
});

test('a write that fails after it was switched off has nothing to say any more', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  let fail;
  file.gate = new Promise((_, no) => (fail = no));
  wake();
  await wait(0);
  await saving.turn(false);
  const { shown } = page;
  fail(problem('QuotaExceededError'));
  await wait(60);
  assert.equal(page.shown, shown);
  assert.equal(file.texts.length, 1);
});

test('who closes the dialog without a place keeps it switched off', async () => {
  const { page, saving } = openPage({
    picker() {
      throw problem('AbortError');
    },
  });
  wake();
  await saving.turn(true);
  assert.equal(prefs.saveFile, false);
  assert.equal(saving.note, words.noPlace);
  assert.deepEqual(page.downloads, []);
});

test('who looks for a new place and closes the dialog again keeps the downloads, and is not told that it stays off', async () => {
  const file = createFile();
  let place = file;
  const { saving } = openPage({
    picker() {
      if (!place) throw problem('AbortError');
      return place;
    },
  });
  await saving.turn(true);
  await wait(0);
  file.error = problem('NotFoundError');
  wake();
  await wait(0);
  assert.equal(saving.note, words.lost);
  place = null;
  await saving.turn(true);
  assert.deepEqual([saving.isOn, saving.note], [true, words.inDownloads]);
});

test('where the dialog is forbidden it goes on with downloads', async () => {
  const { page, saving } = openPage({
    picker() {
      throw problem('SecurityError');
    },
  });
  wake();
  await saving.turn(true);
  assert.equal(prefs.saveFile, true);
  assert.equal(page.downloads.length, 1);
});

test('a file that cannot be written any more is replaced by downloads', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.error = problem('NotFoundError');
  state.mode = 'play';
  wake();
  await wait(0);
  assert.deepEqual(page.downloads, [], 'not in the middle of swimming');
  assert.equal(saving.note, words.lost);
  state.mode = 'paused';
  saving.moment();
  assert.equal(page.downloads.length, 1);
  assert.deepEqual(unpack(await page.downloads[0].blob.text()).entries['voyage-cetus'].awake, ['mira']);
});

test('if the browser takes the permission back it asks at the next start, and never without a click', async () => {
  const file = createFile();
  let asked = 0;
  file.requestPermission = async () => {
    asked++;
    return (file.permission = 'granted');
  };
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.permission = 'prompt';
  wake();
  saving.moment();
  await wait(60);
  assert.equal(asked, 0);
  assert.equal(file.interruptions, 0);
  assert.equal(saving.note, words.asks);
  saving.started();
  await settle();
  await wait(0);
  assert.equal(asked, 1);
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['mira']);
  saving.started();
  await settle();
  assert.equal(asked, 1, 'once is enough');
});

test('pressing Automatic again asks for the same file and not for a new place', async () => {
  const file = createFile();
  let answer;
  file.requestPermission = () => new Promise((go) => (answer = go));
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await saving.turn(true);
  assert.equal(page.asked.length, 1);
  assert.equal(answer, undefined, 'the browser still allows the file');
  file.permission = 'prompt';
  wake();
  await wait(0);
  saving.turn(true);
  await settle();
  assert.equal(saving.note, words.asks, 'as long as nobody has answered');
  file.permission = 'granted';
  answer('granted');
  await settle();
  await wait(0);
  assert.equal(page.asked.length, 1);
  assert.equal(saving.note, words.inFile('cetus-space-whale-save.json'));
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['mira']);
});

test('a refused permission leads to downloads', async () => {
  const file = createFile();
  file.answer = 'denied';
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.permission = 'prompt';
  wake();
  await wait(0);
  saving.started();
  await settle();
  assert.equal(saving.note, words.lost);
  assert.deepEqual(page.downloads, []);
  saving.moment();
  assert.equal(page.downloads.length, 1);
  assert.equal(prefs.saveFile, true);
});

test('a press that the browser does not take for a click is no refusal', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.permission = 'prompt';
  wake();
  await wait(0);
  const { requestPermission } = file;
  file.requestPermission = async () => {
    throw problem('SecurityError');
  };
  await saving.started();
  assert.equal(saving.note, words.asks);
  file.requestPermission = requestPermission;
  await saving.started();
  await wait(0);
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['mira']);
});

test('a file that another computer has written into is united and not overwritten', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.permission = 'prompt';
  state.mode = 'play';
  wake('mira');
  await wait(0);
  file.texts.push(pack(elsewhere(), new Date('2026-12-26T10:00:00Z')));
  await saving.started();
  await wait(0);
  assert.deepEqual([...lastFile(file)['voyage-cetus'].awake].sort(), ['diphda', 'menkar', 'mira']);
  assert.deepEqual([...state.awake].sort(), ['diphda', 'menkar', 'mira']);
  assert.equal(page.restored, 1);
  assert.equal(saving.news, words.loaded({ awake: 2, visited: 0, friends: 2 }));
  assert.deepEqual(page.changed, [['saveFile', true]], 'the settings of the other computer stay there');
});

test('a file that is protected against writing leads to downloads, not to a new question at every start', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.error = problem('NotAllowedError'); // although the page has its permission
  wake();
  await wait(0);
  assert.equal(saving.note, words.lost);
  saving.moment();
  assert.equal(page.downloads.length, 1);
});

test('a file that cannot be read right now is not overwritten unread', async () => {
  const file = createFile();
  const { saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.permission = 'prompt';
  wake();
  await wait(0);
  const count = file.texts.length;
  const { getFile } = file;
  file.getFile = async () => {
    throw problem('NotReadableError');
  };
  await saving.started();
  await wait(60);
  assert.equal(file.texts.length, count);
  assert.equal(saving.note, words.lost);
  // but if it is only gone, a new one takes its place
  file.getFile = async () => {
    throw problem('NotFoundError');
  };
  await saving.turn(false);
  await saving.turn(true);
  file.permission = 'prompt';
  wake('menkar');
  await wait(0);
  await saving.started();
  await wait(0);
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['mira', 'menkar']);
  file.getFile = getFile;
});

test('a file that a newer version of the game has written is left alone', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.permission = 'prompt';
  wake();
  await wait(0);
  const newer = pack(elsewhere()).replace('"version": 1', '"version": 2');
  assert.equal(unpack(newer).problem, 'newer');
  file.texts.push(newer);
  await saving.started();
  await wait(60);
  assert.equal(file.texts.at(-1), newer);
  assert.equal(saving.note, words.lost);
  saving.moment();
  assert.equal(page.downloads.length, 1, 'what was done here lands in the downloads');
});

test('switched off while the browser still asks, the answer does not matter any more', async () => {
  const file = createFile();
  let answer;
  file.requestPermission = () => new Promise((go) => (answer = go));
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  file.permission = 'prompt';
  wake();
  await wait(0);
  saving.started();
  await saving.turn(false);
  const count = file.texts.length;
  const { shown } = page;
  file.permission = 'granted';
  answer('granted');
  await wait(60);
  assert.equal(file.texts.length, count);
  assert.equal(page.shown, shown);
});

test('what was given up on purpose does not come back out of its own file', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  wake('mira');
  await wait(0);
  file.permission = 'prompt';
  resetVoyage(); // the player starts over
  await wait(20);
  assert.equal(saving.note, words.asks);
  await saving.started();
  await wait(0);
  assert.deepEqual(lastFile(file)['voyage-cetus'], { awake: [], visited: [], krill: 0, seconds: 0, finished: false, again: 1 });
  assert.equal(state.awake.size, 0);
  assert.equal(page.restored, 0);
});

test('whoever starts over on one computer finds it like that on the other one', async () => {
  const file = createFile();
  const { page, saving } = openPage({ picker: () => file });
  await saving.turn(true);
  wake('mira');
  await wait(0);
  file.permission = 'prompt';
  await wait(20);
  const { entries } = await unpack(file.texts.at(-1));
  const anew = { awake: [], visited: [], krill: 0, seconds: 0, finished: false, again: 1 };
  file.texts.push(pack({ ...entries, 'voyage-cetus': anew }, new Date('2026-12-26T10:00:00Z')));
  wake('menkar'); // the browser asks for the file again
  await wait(0);
  await saving.started();
  await wait(0);
  assert.deepEqual([state.awake.size, state.again], [0, 1]);
  assert.equal(page.restored, 1);
  assert.deepEqual(lastFile(file)['voyage-cetus'], anew);
});

test('it knows when a new file could replace the only copy of what a player has done', async () => {
  const { saving } = openPage({ picker: () => createFile() });
  assert.equal(saving.couldReplace, true, 'a browser that holds nothing, perhaps because it forgot');
  swim();
  assert.equal(saving.couldReplace, true);
  wake();
  assert.equal(saving.couldReplace, false, 'now the new file has something to offer itself');
  await saving.turn(true);
  resetVoyage();
  assert.equal(saving.couldReplace, false, 'it is on already');
  await saving.turn(false);
  loseEverything();
  assert.equal(openPage({ picker: () => createFile() }).saving.couldReplace, true);
  const framed = openPage({ picker: () => createFile(), frame: 'foreign' });
  assert.equal(framed.saving.couldReplace, false, 'there the dialog does not open anyway');
  assert.equal(openPage().saving.couldReplace, false, 'downloads never replace anything');
});
