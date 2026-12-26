// What the browser keeps, what happens if it refuses to, and who hears about a change.
import assert from 'node:assert/strict';
import { test } from 'node:test';

/** a browser's localStorage. full: it takes nothing new, as if there was no room left */
function createStorage(entries = {}) {
  const held = new Map(Object.entries(entries));
  return {
    full: false,
    get length() {
      return held.size;
    },
    key: (i) => [...held.keys()][i] ?? null,
    getItem: (name) => held.get(name) ?? null,
    setItem(name, text) {
      if (this.full) throw new DOMException('no room', 'QuotaExceededError');
      held.set(name, String(text));
    },
    removeItem: (name) => held.delete(name),
  };
}
let visits = 0;
/** the module as it starts when the page is opened */
const visit = (storage) => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      if (!storage) throw new DOMException('not in this frame', 'SecurityError');
      return storage;
    },
  });
  return import('../src/core/store.js?visit=' + visits++);
};

test('it lists its own entries and leaves those of others alone', async () => {
  const storage = createStorage({ 'cetus-old': '1', other: 'x', 'cetus2-last': '{"voyage":"solar"}' });
  const { store } = await visit(storage);
  store.set('voyage-cetus', { awake: ['mira'] });
  assert.deepEqual(store.keys().sort(), ['last', 'voyage-cetus']);
  store.remove('last');
  assert.deepEqual(store.keys(), ['voyage-cetus']);
  assert.equal(store.get('last'), null);
  assert.equal(storage.getItem('other'), 'x');
});

test('what the browser has no room for stays at least until the page is closed', async () => {
  const storage = createStorage({ 'cetus2-logbook': '{"animals":{"orca":1}}' });
  const { store } = await visit(storage);
  storage.full = true;
  store.set('logbook', { animals: { orca: 3 } });
  store.set('last', { voyage: 'solar' });
  assert.deepEqual(store.get('logbook'), { animals: { orca: 3 } });
  assert.deepEqual(store.keys().sort(), ['last', 'logbook']);
  storage.full = false;
  store.set('logbook', { animals: { orca: 4 } });
  assert.equal(storage.getItem('cetus2-logbook'), '{"animals":{"orca":4}}');
  assert.deepEqual(store.get('logbook'), { animals: { orca: 4 } });
  storage.full = true;
  store.set('logbook', { animals: { orca: 5 } });
  store.remove('logbook');
  assert.equal(store.get('logbook'), null, 'nothing old comes back');
});

test('a frame without any storage remembers too, and later changes to an object do not slip in', async () => {
  const { store } = await visit(null);
  const book = { animals: { orca: 1 } };
  store.set('logbook', book);
  book.animals.orca = 2;
  assert.deepEqual(store.get('logbook'), { animals: { orca: 1 } });
  assert.deepEqual(store.keys(), ['logbook']);
  store.remove('logbook');
  assert.deepEqual(store.keys(), []);
});

test('it knows whether anything will be left after the page is closed', async () => {
  const storage = createStorage({ other: 'x' });
  const { store } = await visit(storage);
  assert.equal(store.lasts(), true);
  assert.equal(storage.length, 1, 'and leaves no trace of having tried');
  storage.full = true;
  assert.equal(store.lasts(), false);
  assert.equal((await visit(null)).store.lasts(), false);
});

test('whoever watches hears of every real change, with the value before it', async () => {
  const { store } = await visit(createStorage());
  const heard = [];
  store.watch((...change) => heard.push(structuredClone(change)));
  store.set('last', { seed: 1 });
  store.set('last', { seed: 1 });
  store.set('last', { seed: 2 });
  store.remove('last');
  store.remove('last');
  assert.deepEqual(heard, [
    ['last', { seed: 1 }, null],
    ['last', { seed: 2 }, { seed: 1 }],
    ['last', null, { seed: 2 }],
  ]);
});

test('only settings that somebody has chosen are kept', async () => {
  const storage = createStorage();
  const first = await visit(storage);
  assert.equal(first.prefs.sound, true);
  first.prefs.sound = false;
  first.savePrefs();
  assert.deepEqual(first.store.get('prefs'), { sound: false });
  first.prefs.sound = true;
  first.savePrefs();
  assert.deepEqual(first.store.get('prefs'), { sound: true }, 'choosing the usual again is a choice too');
  const second = await visit(storage);
  second.prefs.quality = 'low';
  second.savePrefs();
  assert.deepEqual(second.store.get('prefs'), { sound: true, quality: 'low' });
  const damaged = await visit(createStorage({ 'cetus2-prefs': '7' }));
  damaged.prefs.calm = true;
  damaged.savePrefs();
  assert.deepEqual(damaged.store.get('prefs'), { calm: true });
});

/** the game open so many times in one browser: a change in one tab is told to all others, as browsers do it. isAsleep: those that hear nothing */
async function openTabs(count, storage = createStorage()) {
  const tabs = [];
  for (let i = 0; i < count; i++) {
    const tab = { listeners: [], isAsleep: false };
    globalThis.addEventListener = /** @type {any} */ ((name, handler) => name === 'storage' && tab.listeners.push(handler));
    tabs.push(Object.assign(tab, await visit(storage)));
  }
  delete globalThis.addEventListener;
  /** somebody chooses something there */
  const choose = (tab, change) => {
    const before = storage.getItem('cetus2-prefs');
    Object.assign(tab.prefs, change);
    tab.savePrefs();
    if (storage.getItem('cetus2-prefs') === before) return;
    for (const other of tabs) if (other !== tab && !other.isAsleep) other.listeners.forEach((hear) => hear({ key: 'cetus2-prefs' }));
  };
  return { tabs, choose, kept: () => JSON.parse(storage.getItem('cetus2-prefs')) };
}

test('of the settings in two tabs the last change of each one counts, also when a tab has not heard of the other', async () => {
  for (const isAsleep of [false, true]) {
    const { tabs, choose, kept } = await openTabs(2);
    const [one, two] = tabs;
    two.isAsleep = isAsleep;
    choose(one, { sound: false });
    choose(two, { calm: true });
    assert.deepEqual(kept(), { sound: false, calm: true });
    choose(two, { sound: true });
    choose(one, { invert: true });
    // whoever sleeps had the sound on all the time, so it has changed nothing
    assert.deepEqual(kept(), { sound: !isAsleep, calm: true, invert: true });
  }
});

test('what is set in one tab holds in the other one at once, and that one hears of it once', async () => {
  const { tabs, choose } = await openTabs(2);
  const [one, two] = tabs;
  const heard = [];
  two.onPrefs((keys) => heard.push(keys));
  choose(one, { volumes: { ...one.prefs.volumes, music: 0.5 } });
  assert.deepEqual(two.prefs.volumes, { all: 1, music: 0.5, animals: 1, sounds: 1 });
  choose(two, { volumes: { ...two.prefs.volumes, sounds: 0.3 } });
  assert.deepEqual(one.prefs.volumes, { all: 1, music: 0.5, animals: 1, sounds: 0.3 });
  choose(one, { quality: 'low', brightness: 1.2 });
  assert.deepEqual(heard, [['volumes'], ['quality', 'brightness']]);
});

test('each tab keeps its own save file, so that wish does not wander', async () => {
  const { tabs, choose, kept } = await openTabs(2);
  const [one, two] = tabs;
  choose(one, { saveFile: true });
  assert.equal(two.prefs.saveFile, false, 'it has no file, and would hand over one download after the other');
  choose(two, { calm: true });
  assert.deepEqual(kept(), { saveFile: true, calm: true });
});
