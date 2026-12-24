// The save file: everything the game keeps as one small file, for a browser that forgets or a device that changes.
// The first half is plain data and also runs without a browser: what may come in, out and in, how two states become one.
// createSaveFile() at the end keeps a file up to date by itself. An entry is what core/store.js keeps under one key.
import { prefs, store } from '../core/store.js';
import { COMPANIONS, PHENOMENA, VISITORS } from '../data/phenomena.js';
import { SPECIES_IDS } from '../data/species.js';
import { texts } from '../data/texts.js';
import { VOYAGES } from '../data/voyages.js';
import { EXCHANGES_FOR_FRIENDSHIP, saveVoyage, slotOf, state, takeIn } from './state.js';

export const FILE_NAME = 'cetus-space-whale-save.json';
const FORMAT = 'cetus-space-whale-save';
const VERSION = 1;
export const LARGEST = 2e6; // characters. About a thousand endless skies, so no real save is ever too large
const MOST = { krill: 1e9, seconds: 1e9, exchanges: 1e6, sky: 999999, worlds: 64 };
const WRITE_EVERY = 20000; // milliseconds between two writes into the same file, unless something great happens
const DOWNLOAD_EVERY = 120000; // and between two files that are downloaded by themselves

/* ================= what may come in ================= */
const SKY = '[1-9]\\d{0,5}'; // the number of an endless sky
const VOYAGE = new RegExp(`^voyage-(?:cetus|solar|endless-${SKY})$`);
const ENDLESS_WORLD = new RegExp(`^e(${SKY})-([a-z]{3,20})$`);
const ENDLESS_SIGHT = new RegExp(`^(?:${[...VISITORS.map((o) => o.kind), ...COMPANIONS.map((o) => o.id)].join('|')})-${SKY}$`);
const SIGHTS = new Set(Object.values(PHENOMENA).flatMap((list) => list.map((o) => o.id)));
const WORLDS = new Map(Object.values(VOYAGES).flatMap((v) => v.bodies.map(({ id, name }) => [id, { name, voyage: v.id }])));

const isObject = (thing) => typeof thing === 'object' && thing !== null && !Array.isArray(thing);
const partsOf = (thing) => (isObject(thing) ? Object.entries(thing) : []);
const itemsOf = (thing) => (Array.isArray(thing) ? thing : []);
/** a whole number from 0 to most, or null if it makes no sense */
const amount = (number, most) => (typeof number === 'number' && number >= 0 && number <= most ? Math.round(number) : null);
const listOf = (ids, belongs) => [...new Set(itemsOf(ids))].filter((id) => typeof id === 'string' && belongs(id));
/** The slot a world belongs to and its name, as the game itself knows them, so that no word from a file ever gets on the screen */
function worldOf(id) {
  const known = WORLDS.get(id);
  if (known) return { ...known, slot: slotOf(known.voyage) };
  const [, sky, name] = ENDLESS_WORLD.exec(id) ?? [];
  return sky ? { name: name[0].toUpperCase() + name.slice(1), voyage: 'endless', slot: slotOf('endless', sky) } : null;
}

const CHECKS = {
  logbook(book) {
    const clean = { worlds: {}, animals: {}, phenomena: {} };
    for (const [id] of partsOf(book.worlds)) {
      const world = worldOf(id);
      if (world) clean.worlds[id] = { name: world.name, voyage: world.voyage };
    }
    for (const [id, exchanges] of partsOf(book.animals)) {
      const n = amount(exchanges, MOST.exchanges);
      if (n !== null && SPECIES_IDS.includes(id)) clean.animals[id] = n;
    }
    for (const [id] of partsOf(book.phenomena)) if (SIGHTS.has(id) || ENDLESS_SIGHT.test(id)) clean.phenomena[id] = true;
    return clean;
  },
  last({ voyage, seed, species }) {
    const isSky = Number.isInteger(seed) && seed > 0 && seed <= MOST.sky;
    if (voyage === 'endless' ? !isSky : !Object.keys(VOYAGES).includes(voyage)) return null;
    return { voyage, seed: isSky ? seed : 1, species: SPECIES_IDS.includes(species) ? species : 'humpback' };
  },
  prefs(prefs) {
    const clean = {};
    for (const key of ['sound', 'invert', 'calm']) if (typeof prefs[key] === 'boolean') clean[key] = prefs[key];
    if (Object.keys(texts.settings.sharpnessNames).includes(prefs.sharpness)) clean.sharpness = prefs.sharpness;
    return clean;
  },
};
function checkVoyage(slot, { awake, visited, krill, seconds, finished }) {
  const worlds = (ids) => listOf(ids, (id) => worldOf(id)?.slot === slot).slice(0, MOST.worlds);
  return {
    awake: worlds(awake),
    visited: worlds(visited),
    krill: amount(krill, MOST.krill) ?? 0,
    seconds: amount(seconds, MOST.seconds) ?? 0,
    finished: finished === true,
  };
}
const isEntry = (key) => key === 'lessons' || VOYAGE.test(key) || Object.hasOwn(CHECKS, key);
/** Takes over only what the game knows and what makes sense. Everything else is left out without a word */
export function check(entries) {
  const clean = {};
  for (const [key, value] of partsOf(entries)) {
    if (key === 'lessons') clean.lessons = listOf(value, (id) => Object.keys(texts.lessons).includes(id));
    else if (isEntry(key) && isObject(value)) {
      const good = VOYAGE.test(key) ? checkVoyage(key, value) : CHECKS[key](value);
      if (good) clean[key] = good;
    }
  }
  return clean;
}

/* ================= out and in ================= */
export function pack(entries, date = new Date()) {
  const text = JSON.stringify({ format: FORMAT, version: VERSION, date: date.toISOString(), entries }, null, 2);
  // a person should be able to read it, so lists and short things stand on one line
  const inOneLine = (inside) => inside.trim().replace(/\s*\n\s*/g, ' ');
  return (
    text
      .replace(/\[([^[\]{}]+)\]/g, (_, inside) => `[${inOneLine(inside)}]`)
      .replace(/\{([^[\]{}]+)\}/g, (whole, inside) => (inOneLine(inside).length < 90 ? `{ ${inOneLine(inside)} }` : whole)) + '\n'
  );
}
/** the text of a file: { entries, date }, or { problem: 'large' | 'broken' | 'foreign' | 'newer' } */
export function unpack(text) {
  if (text.length > LARGEST) return { problem: 'large' };
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, '')); // some editors put this invisible mark in front
  } catch {
    return { problem: text.includes(FORMAT) ? 'broken' : 'foreign' };
  }
  if (!isObject(data) || data.format !== FORMAT) return { problem: 'foreign' };
  if (!Number.isInteger(data.version) || !isObject(data.entries)) return { problem: 'broken' };
  if (data.version > VERSION) return { problem: 'newer' };
  return { entries: check(data.entries), date: data.date };
}
/** source: a File or a text */
async function read(source) {
  if (source.size > LARGEST) return { problem: 'large' };
  return unpack(typeof source === 'string' ? source : await source.text());
}

/* ================= two states become one ================= */
const union = (a, b) => [...new Set([...itemsOf(a), ...itemsOf(b)])];
/** is voyage a further than voyage b? The finale counts most, then worlds, then time, then krill */
export function isFurther(a, b) {
  const steps = (v) => [v?.finished ? 1 : 0, (v?.awake?.length ?? 0) + (v?.visited?.length ?? 0), v?.seconds ?? 0, v?.krill ?? 0];
  const [x, y] = [steps(a), steps(b)];
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}
/** here: what the browser holds, there: what a file holds. Whatever was reached on one side stays, so nobody loses anything by loading */
export function merge(here, there) {
  const both = { ...there, ...here };
  for (const key of Object.keys(here)) {
    const [a, b] = [here[key], there[key]];
    if (!a || !b) continue;
    if (key === 'logbook') {
      const animals = { ...a.animals };
      for (const [id, n] of partsOf(b.animals)) animals[id] = Math.max(n, animals[id] ?? 0);
      both.logbook = { worlds: { ...b.worlds, ...a.worlds }, animals, phenomena: { ...b.phenomena, ...a.phenomena } };
    } else if (key === 'prefs') both.prefs = { ...b, ...a };
    else if (key === 'lessons') both.lessons = union(a, b);
    else if (key === 'last') {
      // the title goes on with this one
      if (isFurther(there[slotOf(b.voyage, b.seed)], here[slotOf(a.voyage, a.seed)])) both.last = b;
    } else both[key] = { ...(isFurther(b, a) ? b : a), awake: union(a.awake, b.awake), visited: union(a.visited, b.visited) };
  }
  return both;
}

/** How much a player would miss a change of one entry: 2 a world woke, a friend was made or a voyage was finished, 1 a new find, 0 the rest */
export function weight(key, now, before) {
  if (!now) return 0;
  if (VOYAGE.test(key)) {
    const woke = itemsOf(now.awake).some((id) => !itemsOf(before?.awake).includes(id));
    return woke || (now.finished && !before?.finished) ? 2 : 0;
  }
  if (key !== 'logbook') return 0;
  const trusts = (book, id) => (book?.animals?.[id] ?? 0) >= EXCHANGES_FOR_FRIENDSHIP;
  if (partsOf(now.animals).some(([id]) => trusts(now, id) && !trusts(before, id))) return 2;
  return partsOf(now).some(([part, finds]) => partsOf(finds).some(([id]) => !Object.hasOwn(before?.[part] ?? {}, id))) ? 1 : 0;
}
/** what a player wants to know about a save. Nobody sleeps in the solar system, so there it counts who was visited */
export function tally(entries) {
  let awake = 0;
  let visited = 0;
  for (const [key, voyage] of Object.entries(entries)) {
    if (key === 'voyage-solar') visited += voyage.visited.length;
    else if (VOYAGE.test(key)) awake += voyage.awake.length;
  }
  const animals = Object.entries(entries.logbook?.animals ?? {});
  return { awake, visited, friends: animals.filter(([id, n]) => id !== 'humpback' && n >= EXCHANGES_FOR_FRIENDSHIP).length };
}

/* ================= at work in the browser ================= */
/** everything the game keeps right now. The switch stays out, because it belongs to this browser */
function collect() {
  const entries = {};
  for (const key of store.keys().filter(isEntry).sort()) entries[key] = store.get(key);
  delete entries.prefs?.saveFile;
  if (!partsOf(entries.prefs).length) delete entries.prefs;
  return entries;
}
/** is there anything in these entries that would be missed if there was nothing but the others? */
const hasMore = (entries, others = {}) => Object.entries(entries).some(([key, value]) => weight(key, value, others[key]));

/** Asks where the file should live. null: the player changed their mind. undefined: this browser has no such dialog or forbids it here */
async function pickPlace() {
  try {
    return await globalThis.showSaveFilePicker({
      suggestedName: FILE_NAME,
      types: [{ description: texts.save.kind, accept: { 'application/json': ['.json'] } }],
    });
  } catch (error) {
    return error.name === 'AbortError' ? null : undefined;
  }
}
async function fill(file, text) {
  const stream = await file.createWritable();
  await stream.write(text);
  await stream.close();
}
async function isAllowed(file) {
  try {
    return (await file.queryPermission({ mode: 'readwrite' })) === 'granted';
  } catch {
    return true; // then writing will tell
  }
}
/** A frame can be forbidden to download, and then a file vanishes without a word. null: there is no way to know */
function mayDownload() {
  if (self === top) return true;
  if (frameElement) return !frameElement.hasAttribute('sandbox') || frameElement.sandbox.contains('allow-downloads');
  // a page without an origin sits in a sandbox, and one with window.claude in an artifact, which swallows every download
  return origin === 'null' || globalThis.claude ? false : null;
}
function handOver(text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = FILE_NAME;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

/** The way to a file only survives a reload in IndexedDB. If that fails, the file is forgotten and nothing worse happens */
const answerTo = (request) =>
  new Promise((done, fail) => {
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  });
async function shelf(mode, action) {
  const opening = indexedDB.open('cetus2', 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore('files');
  const base = await answerTo(opening);
  try {
    return await answerTo(action(base.transaction('files', mode).objectStore('files')));
  } finally {
    base.close();
  }
}
const remember = (file) => shelf('readwrite', (files) => files.put(file, 'save')).catch(() => {});
const recall = () => shelf('readonly', (files) => files.get('save')).catch(() => null);
const forget = () => shelf('readwrite', (files) => files.delete('save')).catch(() => {});

/**
 * Keeps a save file up to date by itself if the player wants that, in the best way that the browser allows.
 * show(): the row in the settings has something new to say. restored(): a save was loaded. change(key, value): sets one of the prefs
 */
export function createSaveFile({ show, restored, change }) {
  const words = texts.save;
  // file: one file is written again and again. ask: the same, but the browser wants a click first. asking: it waits for the answer.
  // download: one new file after the other
  let way = 'download';
  let handle = null; // the file, as the browser gives it to a page
  let stamp = ''; // the date in it when it was written from here
  let written = ''; // what was in it then
  let isWriting = false;
  let again = false; // something changed while it was written
  let lastWrite = 0;
  let isLost = false; // there was a file, but it cannot be reached
  let host = null; // inside a Claude artifact: what hands files to the viewer, as soon as it is there
  let isAsked = false; // the viewer is just being asked about a file
  let trouble = mayDownload() === false ? words.cannot : ''; // why the save is offered as text
  let news = '';
  let finds = 0; // how often something happened that a player would miss
  let learned = []; // lessons that came with a loaded save
  const earlier = prefs.saveFile ? recall() : null;
  const isStuck = () => trouble === words.cannot;

  /** at: when a file was downloaded. owed: since then something happened that a player would miss. Without this note everything is owed */
  const debt = () => {
    const note = store.get('download');
    return { at: 0, owed: !note && hasMore(collect()), ...note };
  };
  const owe = (owed) => store.set('download', { ...debt(), owed });

  store.watch((key, now, before) => {
    if (!isEntry(key)) return;
    if (key === 'lessons' && !now) learned = [];
    // the display writes a list of its own, which knows nothing of the lessons from a file
    if (key === 'lessons' && learned.some((id) => !itemsOf(now).includes(id))) return void store.set(key, union(now, learned));
    const importance = weight(key, now, before);
    if (importance) {
      finds++;
      owe(true);
    }
    if (way === 'file') plan(importance === 2 ? 0 : lastWrite + WRITE_EVERY - Date.now());
  });

  /* ---- one file ---- */
  let timer = 0;
  let due = Infinity;
  /** several changes at the same moment become one write */
  function plan(wait) {
    const at = Date.now() + Math.max(0, wait);
    if (at >= due) return;
    clearTimeout(timer);
    due = at;
    timer = setTimeout(write, at - Date.now());
  }
  async function write() {
    due = Infinity;
    if (way !== 'file') return;
    if (isWriting) return void (again = true);
    const file = handle;
    const isWanted = () => file === handle; // or it was switched off meanwhile
    const entries = collect();
    const content = JSON.stringify(entries);
    if (content === written) return;
    isWriting = true;
    lastWrite = Date.now();
    // A permission can end, for example after a long time in the background. Writing would then open the question of the browser right away
    if (await isAllowed(file)) {
      const date = new Date();
      try {
        await fill(file, pack(entries, date));
        if (isWanted()) {
          [written, stamp] = [content, date.toISOString()];
          remember({ handle, stamp });
          owe(false);
        }
      } catch {
        if (isWanted()) giveUp();
      }
    } else if (isWanted()) askLater();
    isWriting = false;
    if (!again) return;
    again = false;
    plan(0);
  }
  function askLater() {
    way = 'ask';
    show();
  }
  /** the next best way are downloads */
  function giveUp() {
    way = 'download';
    isLost = true;
    owe(hasMore(collect()));
    show();
  }
  /** The browser allows the file again. If somebody else has written into it, for example the same game on another computer, that comes first */
  async function connect() {
    const file = handle;
    let save = {};
    try {
      save = await read(await file.getFile());
    } catch (error) {
      // if it is only gone, the next write brings it back. Else it may hold something, and nobody may overwrite that unread
      if (error.name !== 'NotFoundError') throw error;
    }
    if (file !== handle) return;
    const { entries, date } = save;
    if (entries) {
      written = JSON.stringify(entries);
      delete entries.prefs; // settings belong to the other computer
      if (date !== stamp && hasMore(entries, collect())) {
        take(entries);
        news = words.loaded(tally(entries));
      }
    }
    way = 'file';
    plan(0);
    show();
  }

  /* ---- one file after the other ---- */
  /** byItself: nobody has pressed the button for it */
  function download(byItself = false) {
    if (host) return void askHost(byItself);
    const isSure = mayDownload();
    try {
      if (isSure === false) throw new Error('forbidden');
      handOver(pack(collect()));
      store.set('download', { at: Date.now(), owed: false });
      news = isSure ? words.saved : words.unsure;
      if (!isSure) trouble = words.unsure;
    } catch {
      news = trouble = words.cannot;
      if (prefs.saveFile && way === 'download') change('saveFile', false);
    }
    show();
  }
  /** The viewer is asked about each file. Right in a click or a key press that question can be left out, so nothing may be awaited before save() */
  async function askHost(byItself) {
    if (isAsked) return;
    isAsked = true;
    const known = finds;
    let answer;
    try {
      answer = (await host.save({ filename: FILE_NAME, data: pack(collect()) })).status;
    } catch (error) {
      answer = error?.code;
    }
    isAsked = false;
    if (answer === 'saved') {
      store.set('download', { at: Date.now(), owed: finds !== known });
      news = words.saved;
    } else if (answer === 'declined') {
      news = byItself ? words.offNow : words.notSaved;
      if (byItself) change('saveFile', false); // or the next pause would ask again
    } else if (answer === 'rate_limited') {
      if (!byItself) news = words.tooSoon; // else the next good moment tries again
    } else {
      host = null;
      news = trouble = words.cannot; // the wish stays, because it may work again at the next visit
    }
    show();
  }
  /** the host can come late or never */
  async function awaitHost() {
    try {
      host = await globalThis.claude?.use?.('downloads');
    } catch {
      return; // then it stays as it is
    }
    if (!host?.save) return void (host = null);
    trouble = '';
    if (news === words.cannot) news = '';
    show();
  }
  awaitHost();
  /** a good moment for a file: the player has paused, left or finished a voyage */
  function moment() {
    if (way === 'file') return plan(0);
    const { at, owed } = debt();
    const isTime = Math.abs(Date.now() - at) >= DOWNLOAD_EVERY; // a clock can also be set back
    if (prefs.saveFile && way === 'download' && owed && isTime && !isStuck()) download(true);
  }

  /** unites a save with what is here, in the store and in memory */
  function take(entries) {
    if (state.mode !== 'title' && state.mode !== 'loading') saveVoyage(); // what happened since the last time counts too
    const own = store.get('prefs') ?? {};
    const both = merge(collect(), entries);
    learned = entries.lessons ?? [];
    for (const [key, value] of Object.entries(both)) if (key !== 'prefs') store.set(key, value);
    takeIn();
    owe(hasMore(both, entries));
    for (const [key, value] of partsOf(entries.prefs)) if (!Object.hasOwn(own, key)) change(key, value);
    restored();
  }

  /** Only a click may ask the browser for the file. Nobody waits for the answer, so the game starts meanwhile */
  async function ask() {
    if (way !== 'ask') return;
    way = 'asking';
    const file = handle;
    let answer;
    try {
      answer = await file.requestPermission({ mode: 'readwrite' });
      if (file !== handle) return; // switched off meanwhile
      if (answer === 'granted') await connect();
      else giveUp();
    } catch (error) {
      // a press on a gamepad is no click for some browsers, then the next one counts
      if (!answer && error.name === 'SecurityError') askLater();
      else giveUp();
    }
  }

  return {
    /** one sentence for the row in the settings */
    get note() {
      if (news || trouble) return news || trouble;
      if (!prefs.saveFile) return store.lasts() ? words.off : words.forgets;
      if (way === 'download') return isLost ? words.lost : words.inDownloads;
      return way === 'file' ? words.inFile(handle.name) : words.asks;
    },
    /** the last thing that happened, until hush() */
    get news() {
      return news;
    },
    hush: () => (news = ''),
    say(sentence) {
      news = sentence;
      show();
    },
    /** the save as text, where files do not work or nobody knows whether they do. Else null */
    get text() {
      return trouble ? JSON.stringify(JSON.parse(pack(collect()))) : null;
    },
    /** files certainly do not work here, or not yet */
    get isStuck() {
      return isStuck();
    },
    /** what the switch shows. A wish from the last visit has to wait until files work */
    get isOn() {
      return prefs.saveFile && !isStuck();
    },
    /** This browser holds nothing. Perhaps it has forgotten everything, and then its dialog could replace the only copy, a file from before */
    get couldReplace() {
      return !!globalThis.showSaveFilePicker && self === top && !prefs.saveFile && !hasMore(collect());
    },
    download: () => download(),
    /** the switch. Call it right in the click, or the browser does not open its dialog */
    async turn(on) {
      news = '';
      isLost = false;
      if (!on) {
        [way, handle] = ['download', null];
        forget();
        change('saveFile', false);
        return show();
      }
      if (prefs.saveFile && way !== 'download') return ask(); // there is a file already
      const place = host ? undefined : await pickPlace();
      if (place === null) news = words.noPlace;
      else if (place) {
        [way, handle, written, trouble] = ['file', place, '', ''];
        change('saveFile', true);
        await write();
      } else if (isStuck()) news = trouble;
      else {
        change('saveFile', true);
        moment();
      }
      show();
    },
    /** source: a File or a text */
    async load(source) {
      const save = await read(source).catch(() => ({ problem: 'broken' }));
      if (save.problem) news = words[save.problem];
      else {
        take(save.entries);
        news = words.loaded(tally(save.entries));
      }
      show();
    },
    moment,
    /** the title is there for the first time: goes on with the file of the last visit */
    async begin() {
      const kept = await earlier;
      if (!kept || !prefs.saveFile || handle) return;
      ({ handle, stamp } = kept);
      try {
        if (await isAllowed(handle)) await connect();
        else askLater();
      } catch {
        giveUp();
      }
    },
    /** a click on a start button */
    started: ask,
  };
}
