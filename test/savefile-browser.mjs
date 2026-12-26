// A pretended browser for the tests of the save file: files on a disk, permissions, downloads, the host of an artifact, and a clock in our hands.
// IndexedDB, real permissions and real downloads are tested in Chrome by test/ui/save.test.mjs and test/plays/save.mjs.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { prefs, savePrefs, store } from '../src/core/store.js';
import { createSaveFile, unpack } from '../src/play/savefile.js';
import { loadVoyage, logbook, noteWorld, saveVoyage, state } from '../src/play/state.js';

/* ================= the browser ================= */

/** a file on the disk of the player, as a browser hands it to a page */
export function createFile(name = 'cetus-space-whale-save.json') {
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
/** the entries that such a file holds now */
export const lastFile = (file) => unpack(file.texts.at(-1)).entries;
export const problem = (name) => new DOMException('no', name);

/** What Claude gives to an artifact that may hand out files. It asks the viewer about every single one, and here the test answers */
export function createHost() {
  const files = [];
  const save = ({ filename, data }) =>
    new Promise((done, fail) => {
      files.push({ name: filename, text: data, accept: () => done({ status: 'saved' }), refuse: (code) => fail({ code }) });
    });
  return { files, downloads: Object.freeze({ save }) };
}

let last = null; // the save file of the page that was opened last
/**
 * Opens the page. Returns the save file and what the browser has seen: { saving, page }
 * frame: '' for a page of its own, 'foreign' inside another page, 'sandboxed' inside a page that forbids nearly everything,
 * 'artifact' inside Claude. host: what claude.use('downloads') gives there, or a promise of it. app: what an app around the page can do, see src/play/host.js
 * page.inOtherTab(entries): the same game writes them in another tab
 */
export function openPage({
  picker,
  frame = '',
  blobs = true,
  host = null,
  claude = { use: async (name) => (name === 'downloads' ? host : null) },
  app = undefined,
} = {}) {
  const tabs = []; // who hears of other tabs
  const page = {
    downloads: [],
    asked: [],
    shown: 0,
    restored: 0,
    changed: [],
    inOtherTab(entries) {
      for (const [key, value] of Object.entries(entries)) {
        store.set(key, value);
        for (const hear of tabs) hear({ key: 'cetus2-' + key });
      }
    },
  };
  const made = new Map();
  Object.assign(globalThis, {
    addEventListener: (name, handler) => name === 'storage' && tabs.push(handler),
    self: globalThis,
    top: frame ? {} : globalThis,
    frameElement: null,
    origin: frame === 'sandboxed' ? 'null' : 'https://whale.test',
    claude: frame === 'artifact' ? claude : undefined,
    app,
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
  const saving = createSaveFile({
    show: () => page.shown++,
    restored: () => page.restored++,
    change(key, value) {
      page.changed.push([key, value]);
      prefs[key] = value;
      savePrefs();
    },
  });
  last = saving;
  return { saving, page };
}

/* ================= the player ================= */

export const swim = (seconds = 5, krill = 10) => {
  state.seconds += seconds;
  state.krill += krill;
  saveVoyage();
};
export const wake = (id = 'mira') => {
  noteWorld({ id, name: 'Name' }, 'cetus');
  state.awake.add(id);
  state.visited.add(id);
  saveVoyage();
};
export const loseEverything = () => {
  for (const key of store.keys()) store.remove(key);
  for (const part of Object.values(logbook)) for (const id of Object.keys(part)) delete part[id];
};
/** what a player has done on another device */
export const elsewhere = () => ({
  logbook: {
    worlds: { menkar: { name: 'Menkar', voyage: 'cetus' } },
    animals: { orca: 3, dolphin: 5 },
    phenomena: { m77: true },
  },
  last: { voyage: 'cetus', seed: 1, species: 'orca' },
  lessons: ['steer', 'roll'],
  prefs: { sound: false, calm: true },
  'voyage-cetus': { awake: ['menkar', 'diphda'], visited: ['menkar', 'diphda'], krill: 900, seconds: 1200, finished: false },
});

/* ================= the clock ================= */

/** lets everything run that waits for a promise */
export const settle = async () => {
  for (let i = 0; i < 3; i++) await new Promise((go) => setImmediate(go));
};
export const wait = async (seconds) => {
  mock.timers.tick(seconds * 1000);
  await settle();
};

/** for beforeEach(): a new player with a new clock */
export function begin() {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.UTC(2026, 11, 24) });
  loseEverything();
  Object.assign(prefs, { sound: true, invert: false, calm: false, saveFile: false });
  loadVoyage('cetus', 1);
  state.species = 'humpback';
  state.mode = 'title';
}
/** for afterEach(): nothing goes on in the background of the next test */
export async function end() {
  await last?.turn(false);
  mock.timers.reset();
}
