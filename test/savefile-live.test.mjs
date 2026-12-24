// The save file at work: when it is written, when it is downloaded, what loading does, and what happens if the browser says no.
// The clock and the browser around it are pretended. IndexedDB, permissions and real downloads are tested in Chrome by test/plays/save.mjs.
import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { prefs, savePrefs, store } from '../src/core/store.js';
import { texts } from '../src/data/texts.js';
import { createSaveFile, LARGEST, pack, unpack } from '../src/play/savefile.js';
import { loadVoyage, logbook, noteExchange, noteMeeting, noteWorld, resetVoyage, saveVoyage, state } from '../src/play/state.js';

const SECOND = 1000;
const words = texts.save;
let page; // what the pretended browser has seen
let saving;

/** a file on the disk of the player, as a browser hands it to a page */
function createFile(name = 'cetus-space-whale-save.json') {
  const file = {
    kind: 'file',
    name,
    texts: [], // what it held after each write
    permission: 'granted',
    answer: 'granted', // what the player says when the browser asks
    interruptions: 0, // how often the browser had to ask in the middle of the game
    error: null,
    gate: null, // a promise that holds up the writing
    isOpen: false,
    async createWritable() {
      if (file.permission !== 'granted') {
        // Chrome does not refuse this. It opens its question at once and waits for the answer
        file.interruptions++;
        return new Promise(() => {});
      }
      if (file.error) throw file.error;
      assert.ok(!file.isOpen, 'two writes at the same time');
      file.isOpen = true;
      let text = '';
      return {
        async write(more) {
          text += more;
        },
        async close() {
          await file.gate;
          file.isOpen = false;
          file.texts.push(text);
        },
      };
    },
    getFile: async () => new File([file.texts.at(-1) ?? ''], name),
    queryPermission: async () => file.permission,
    requestPermission: async () => (file.permission = file.answer),
  };
  return file;
}
/** What Claude gives to an artifact that may hand out files. It asks the viewer about every single one, and here the test answers */
function createHost() {
  const files = [];
  const save = ({ filename, data }) =>
    new Promise((done, fail) => {
      files.push({ name: filename, text: data, accept: () => done({ status: 'saved' }), refuse: (code) => fail({ code }) });
    });
  return { files, downloads: Object.freeze({ save }) };
}
/**
 * frame: '' for a page of its own, 'foreign' inside another page, 'sandboxed' inside a page that forbids nearly everything,
 * 'artifact' inside Claude. host: what claude.use('downloads') gives there, or a promise of it
 */
function openPage({
  picker,
  frame = '',
  blobs = true,
  host = null,
  claude = { use: async (name) => (name === 'downloads' ? host : null) },
} = {}) {
  page = { downloads: [], asked: [], shown: 0, restored: 0, changed: [] };
  const made = new Map();
  Object.assign(globalThis, {
    self: globalThis,
    top: frame ? {} : globalThis,
    frameElement: null,
    origin: frame === 'sandboxed' ? 'null' : 'https://whale.test',
    claude: frame === 'artifact' ? claude : undefined,
    showSaveFilePicker:
      picker &&
      (async (wish) => {
        page.asked.push(wish.suggestedName);
        return picker();
      }),
    document: {
      body: { append() {} },
      createElement: () => ({
        click() {
          page.downloads.push({ name: this.download, blob: made.get(this.href) });
        },
        remove() {},
      }),
    },
  });
  URL.createObjectURL = (blob) => {
    if (!blobs) throw new TypeError('not here');
    made.set('blob:' + made.size, blob);
    return 'blob:' + (made.size - 1);
  };
  URL.revokeObjectURL = () => {};
  saving = createSaveFile({
    show: () => page.shown++,
    restored: () => page.restored++,
    change(key, value) {
      page.changed.push([key, value]);
      prefs[key] = value;
      savePrefs();
    },
  });
}
/** lets everything run that waits for a promise */
const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((go) => setImmediate(go));
};
const wait = async (seconds) => {
  mock.timers.tick(seconds * SECOND);
  await settle();
};
const swim = (seconds = 5, krill = 10) => {
  state.seconds += seconds;
  state.krill += krill;
  saveVoyage();
};
const wake = (id = 'mira') => {
  noteWorld({ id, name: 'Name' }, 'cetus');
  state.awake.add(id);
  state.visited.add(id);
  saveVoyage();
};
const loseEverything = () => {
  for (const key of store.keys()) store.remove(key);
  for (const part of Object.values(logbook)) for (const id of Object.keys(part)) delete part[id];
};
const lastFile = (file) => unpack(file.texts.at(-1)).entries;
/** what a player has done on another device */
const elsewhere = () => ({
  logbook: {
    worlds: { menkar: { name: 'Menkar', voyage: 'cetus' } },
    animals: { orca: 3, dolphin: 5 },
    phenomena: { m77: true },
  },
  last: { voyage: 'cetus', seed: 1, species: 'orca' },
  lessons: ['steer', 'roll'],
  prefs: { sound: false, sharpness: 'low' },
  'voyage-cetus': { awake: ['menkar', 'diphda'], visited: ['menkar', 'diphda'], krill: 900, seconds: 1200, finished: false },
});
const problem = (name) => new DOMException('no', name);

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 11, 24) });
  loseEverything();
  Object.assign(prefs, { sound: true, invert: false, sharpness: 'auto', calm: false, saveFile: false });
  loadVoyage('cetus', 1);
  state.species = 'humpback';
  state.mode = 'title';
});
afterEach(async () => {
  await saving?.turn(false);
  mock.timers.reset();
});

/* ================= one file that is kept up to date ================= */

test('switching it on asks once for a place and writes at once', async () => {
  const file = createFile();
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({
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

test('where the dialog is forbidden it goes on with downloads', async () => {
  openPage({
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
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

test('switched off while the browser still asks, the answer does not matter any more', async () => {
  const file = createFile();
  let answer;
  file.requestPermission = () => new Promise((go) => (answer = go));
  openPage({ picker: () => file });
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
  openPage({ picker: () => file });
  await saving.turn(true);
  wake('mira');
  await wait(0);
  file.permission = 'prompt';
  resetVoyage(); // the player starts over
  await wait(20);
  assert.equal(saving.note, words.asks);
  await saving.started();
  await wait(0);
  assert.equal(lastFile(file)['voyage-cetus'], undefined);
  assert.equal(state.awake.size, 0);
  assert.equal(page.restored, 0);
});

/* ================= downloads that come by themselves ================= */

test('after a world woke the next pause downloads a file', async () => {
  openPage();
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
  openPage();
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
  openPage();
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
  openPage();
  await saving.turn(true);
  assert.equal(page.downloads.length, 1);
  assert.ok(!('prefs' in JSON.parse(await page.downloads[0].blob.text()).entries), 'nobody has changed a setting but the switch itself');
  saving.moment();
  await wait(300);
  saving.moment();
  assert.equal(page.downloads.length, 1);
});

test('what was not downloaded before the page closed is still owed at the next visit', async () => {
  openPage();
  await saving.turn(true);
  wake('mira');
  saving.moment();
  await wait(30);
  wake('menkar');
  saving.moment();
  assert.equal(page.downloads.length, 1);
  openPage(); // the page is opened again
  assert.equal(prefs.saveFile, true);
  await wait(300);
  saving.moment();
  assert.equal(page.downloads.length, 1);
});

test('the button downloads whenever it is pressed', async () => {
  openPage();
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

/* ================= where nothing works ================= */

test('in a frame that forbids files it stays off, says so and offers the text', async () => {
  openPage({ frame: 'sandboxed' });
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

test('an artifact swallows every download, so there it does not even try', async () => {
  openPage({ frame: 'artifact' });
  assert.equal(saving.note, words.cannot);
  wake();
  await saving.turn(true);
  saving.download();
  assert.equal(prefs.saveFile, false);
  assert.deepEqual(page.downloads, []);
  assert.deepEqual(unpack(saving.text).entries['voyage-cetus'].awake, ['mira']);
});

/* ================= inside a Claude artifact, where the host hands out the files ================= */

/** an artifact whose host is there already */
async function openArtifact() {
  const { files, downloads } = createHost();
  openPage({ frame: 'artifact', host: downloads });
  await settle();
  return files;
}
const owing = () => store.get('download');

test('the row lights up by itself as soon as the host is there', async () => {
  const { files, downloads } = createHost();
  let arrive;
  openPage({ frame: 'artifact', host: new Promise((go) => (arrive = go)) });
  wake();
  await saving.turn(true);
  await settle();
  assert.deepEqual([saving.isStuck, saving.isOn, saving.note], [true, false, words.cannot]);
  assert.ok(saving.text);
  const { shown } = page;
  arrive(downloads);
  await settle();
  assert.equal(page.shown, shown + 1);
  assert.deepEqual([saving.isStuck, saving.isOn, saving.text, saving.news], [false, false, null, '']);
  assert.equal(saving.note, words.forgets, 'as on every other page without localStorage');
  assert.equal(files.length, 0, 'and nobody is asked anything');
});

test('a host that never comes, gives nothing or breaks leaves the text', async () => {
  const uses = [
    async () => null,
    async () => {},
    async () => ({}),
    () => new Promise(() => {}),
    () => Promise.reject(new Error('no')),
    () => {
      throw new Error('broken');
    },
    undefined,
  ];
  for (const use of uses) {
    openPage({ frame: 'artifact', claude: { use } });
    await settle();
    assert.deepEqual([saving.isStuck, saving.note], [true, words.cannot]);
    assert.ok(saving.text);
  }
});

test('the host does not interrupt what the row is just saying', async () => {
  let arrive;
  openPage({ frame: 'artifact', host: new Promise((go) => (arrive = go)) });
  await saving.load(pack(elsewhere()));
  const { note } = saving;
  arrive(createHost().downloads);
  await settle();
  assert.equal(saving.note, note);
  assert.equal(saving.isStuck, false);
});

test('the button gives the file to the host right in the click', async () => {
  const files = await openArtifact();
  wake();
  const before = owing();
  saving.download();
  assert.equal(files.length, 1, 'without waiting for anything');
  assert.equal(files[0].name, 'cetus-space-whale-save.json');
  assert.deepEqual(unpack(files[0].text).entries['voyage-cetus'].awake, ['mira']);
  await settle();
  assert.deepEqual(owing(), before, 'as long as nobody has answered');
  assert.notEqual(saving.note, words.saved);
  await wait(30);
  files[0].accept();
  await settle();
  assert.equal(saving.note, words.saved);
  assert.deepEqual(owing(), { at: Date.now(), owed: false });
  assert.deepEqual(page.downloads, [], 'a link would not work there');
});

test('switched on it asks at once, and then at every pause with something new', async () => {
  const files = await openArtifact();
  wake('mira');
  saving.turn(true);
  assert.equal(files.length, 1, 'right in the click');
  files[0].accept();
  await settle();
  assert.deepEqual([saving.isOn, prefs.saveFile, saving.note], [true, true, words.saved]);
  await wait(300);
  saving.moment();
  assert.equal(files.length, 1, 'nothing new, no question');
  wake('menkar');
  saving.moment();
  assert.equal(files.length, 2, 'right in the key press');
  assert.deepEqual(unpack(files[1].text).entries['voyage-cetus'].awake, ['mira', 'menkar']);
  files[1].accept();
  await settle();
  wake('diphda');
  await wait(119);
  saving.moment();
  assert.equal(files.length, 2, 'two minutes between two questions');
  await wait(1);
  saving.moment();
  assert.equal(files.length, 3);
});

test('whoever says no to a file that came by itself is not asked again', async () => {
  const files = await openArtifact();
  await saving.turn(true);
  wake();
  const before = owing();
  saving.moment();
  files[0].refuse('declined');
  await settle();
  assert.deepEqual([saving.isOn, prefs.saveFile, saving.note], [false, false, words.offNow]);
  assert.deepEqual(owing(), before, 'nothing was saved, so it is still owed');
  wake('menkar');
  await wait(300);
  saving.moment();
  assert.equal(files.length, 1);
  assert.equal(saving.isStuck, false, 'the button still works');
});

test('a no to the button is only a no to this one file', async () => {
  const files = await openArtifact();
  await saving.turn(true);
  wake();
  const before = owing();
  saving.download(new Event('click')); // as a button calls it
  files[0].refuse('declined');
  await settle();
  assert.equal(saving.note, words.notSaved);
  assert.equal(saving.isOn, true);
  assert.deepEqual(owing(), before);
  saving.moment();
  assert.equal(files.length, 2);
});

test('if it was too quick, the next good moment tries again', async () => {
  const files = await openArtifact();
  await saving.turn(true);
  wake();
  const before = owing();
  saving.moment();
  saving.say('Something else.');
  files[0].refuse('rate_limited');
  await settle();
  assert.deepEqual([saving.isOn, saving.isStuck, saving.news], [true, false, 'Something else.']);
  assert.deepEqual(owing(), before);
  saving.moment();
  assert.equal(files.length, 2);
  files[1].accept();
  await settle();
  assert.equal(owing().owed, false);
  saving.download();
  files[2].refuse('rate_limited');
  await settle();
  assert.equal(saving.note, words.tooSoon, 'who presses the button is told');
});

test('if the host cannot do it after all, the text comes back', async () => {
  const codes = ['host_unavailable', 'unavailable', 'not_granted', 'capability_disabled', 'capability_removed', 'extension_not_enabled'];
  for (const code of [...codes, 'something_new', undefined]) {
    loseEverything();
    const files = await openArtifact();
    await saving.turn(true);
    wake();
    const before = owing();
    saving.moment();
    files[0].refuse(code);
    await settle();
    assert.deepEqual([saving.isStuck, saving.isOn, saving.note], [true, false, words.cannot], code);
    assert.equal(prefs.saveFile, true, 'perhaps it works again at the next visit');
    assert.deepEqual(unpack(saving.text).entries['voyage-cetus'].awake, ['mira']);
    assert.deepEqual(owing(), before, code);
    await wait(300);
    saving.moment();
    saving.download();
    assert.equal(files.length, 1, 'and nobody is asked any more');
    delete state.awake;
    state.awake = new Set();
  }
});

test('a host that throws or answers nonsense does not stop anything', async () => {
  const nonsense = [
    () => {
      throw new Error('broken');
    },
    () => undefined,
    async () => null,
    async () => ({ status: 'maybe' }),
    () => Promise.reject(),
  ];
  for (const save of nonsense) {
    openPage({ frame: 'artifact', host: { save } });
    await settle();
    saving.download();
    await settle();
    assert.equal(saving.note, words.cannot);
  }
});

test('a wish from the last visit waits until the host is there', async () => {
  prefs.saveFile = true;
  savePrefs();
  const { files, downloads } = createHost();
  let arrive;
  openPage({ frame: 'artifact', host: new Promise((go) => (arrive = go)) });
  assert.equal(saving.isOn, false, 'the switch does not promise what does not work yet');
  wake();
  saving.moment();
  await settle();
  assert.equal(prefs.saveFile, true, 'but the wish is not forgotten');
  arrive(downloads);
  await settle();
  assert.equal(saving.isOn, true);
  assert.equal(files.length, 0, 'nobody is asked out of the blue');
  saving.moment();
  assert.equal(files.length, 1);
});

test('what happens while the viewer is asked is still owed afterwards', async () => {
  const files = await openArtifact();
  await saving.turn(true);
  wake('mira');
  saving.moment();
  wake('menkar'); // the player swims on and has not answered yet
  saving.moment();
  saving.download();
  assert.equal(files.length, 1, 'one question at a time');
  files[0].accept();
  await settle();
  assert.deepEqual(owing(), { at: Date.now(), owed: true });
  await wait(120);
  saving.moment();
  assert.equal(files.length, 2);
  assert.deepEqual(unpack(files[1].text).entries['voyage-cetus'].awake, ['mira', 'menkar']);
});

test('if the browser cannot make a file at all it goes back to off', async () => {
  openPage({ blobs: false });
  wake();
  await saving.turn(true);
  assert.equal(prefs.saveFile, false);
  assert.equal(saving.note, words.cannot);
  assert.ok(saving.text);
});

test('a place for one file helps where downloads have failed', async () => {
  const file = createFile();
  let place = null;
  openPage({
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
  openPage({ frame: 'foreign' });
  assert.equal(saving.text, null);
  wake();
  await saving.turn(true);
  assert.equal(page.downloads.length, 1);
  assert.equal(prefs.saveFile, true);
  assert.equal(saving.note, words.unsure);
  assert.ok(saving.text);
});

test('on a page of its own there is no text to copy', async () => {
  openPage();
  wake();
  saving.download();
  assert.equal(saving.text, null);
});

/* ================= loading ================= */

test('a loaded save reaches the store, the logbook and the voyage in memory', async () => {
  openPage();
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
  openPage();
  state.mode = 'paused';
  wake('mira');
  state.krill = 77; // not saved yet
  state.awake.add('tauCeti');
  await saving.load(pack(elsewhere()));
  assert.deepEqual([...state.awake].sort(), ['diphda', 'menkar', 'mira', 'tauCeti']);
  assert.deepEqual([...store.get('voyage-cetus').awake].sort(), ['diphda', 'menkar', 'mira', 'tauCeti']);
});

test('looking at a file on the title does not begin a voyage', async () => {
  openPage();
  await saving.load(pack({ logbook: { worlds: {}, animals: { orca: 1 }, phenomena: {} } }));
  assert.deepEqual(
    store.keys().filter((key) => key !== 'download'),
    ['logbook'],
  );
});

test('a file that is no save changes nothing and says so', async () => {
  openPage();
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
  openPage();
  store.set('prefs', { sound: true });
  await saving.load(pack(elsewhere()));
  assert.deepEqual(page.changed, [['sharpness', 'low']]);
});

test('lessons from the file stay learned, although the display writes a list of its own', async () => {
  openPage();
  await saving.load(pack(elsewhere()));
  store.set('lessons', ['call']); // as play/hud.js does
  assert.deepEqual([...store.get('lessons')].sort(), ['call', 'roll', 'steer']);
  store.remove('lessons');
  assert.equal(store.get('lessons'), null, 'forgetting them still works');
  store.set('lessons', ['call']);
  assert.deepEqual(store.get('lessons'), ['call']);
});

test('after loading, a new file is only owed if there is more here than in the loaded one', async () => {
  openPage();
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
  openPage();
  await saving.load(pack(elsewhere()));
  await saving.turn(true);
  assert.deepEqual(page.downloads, []);
  assert.equal(saving.isOn, true);
});

test('a loaded save goes into the file that is kept up to date', async () => {
  const file = createFile();
  openPage({ picker: () => file });
  await saving.turn(true);
  await wait(0);
  await saving.load(pack(elsewhere()));
  await wait(0);
  assert.deepEqual(lastFile(file)['voyage-cetus'].awake, ['menkar', 'diphda']);
});

test('odd things in the store never stop the game', async () => {
  const file = createFile();
  openPage({ picker: () => file });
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

test('it knows when a new file could replace the only copy of what a player has done', async () => {
  openPage({ picker: () => createFile() });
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
  openPage({ picker: () => createFile() });
  assert.equal(saving.couldReplace, true);
  openPage({ picker: () => createFile(), frame: 'foreign' });
  assert.equal(saving.couldReplace, false, 'there the dialog does not open anyway');
  openPage();
  assert.equal(saving.couldReplace, false, 'downloads never replace anything');
});

test('a damaged note about the last download does not keep the next file away', async () => {
  openPage();
  await saving.turn(true);
  for (const odd of [{ owed: true }, 7, 'x', []]) {
    store.set('download', odd);
    page.downloads.length = 0;
    wake(['mira', 'menkar', 'diphda', 'tauCeti'].find((id) => !state.awake.has(id)));
    saving.moment();
    assert.equal(page.downloads.length, 1, JSON.stringify(odd));
  }
});

test('the row says in every state what happens', async () => {
  const file = createFile('whale.json');
  openPage({ picker: () => file });
  assert.equal(saving.note, words.forgets, 'there is no localStorage in this test');
  globalThis.localStorage = { length: 0, key: () => null, getItem: () => null, setItem() {}, removeItem() {} };
  assert.equal(saving.note, words.off);
  delete globalThis.localStorage;
  await saving.turn(true);
  assert.equal(saving.note, words.inFile('whale.json'));
  await saving.turn(false);
  assert.equal(saving.note, words.forgets);
  openPage();
  await saving.turn(true);
  assert.equal(saving.note, words.inDownloads);
  saving.download();
  assert.equal(saving.news, words.saved);
  saving.hush();
  assert.equal(saving.news, '');
  assert.equal(saving.note, words.inDownloads);
});
