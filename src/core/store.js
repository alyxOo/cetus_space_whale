// Keeps small things in the browser. Every access may fail (private windows, strict settings), and the game must not mind.
const PREFIX = 'cetus2-';
const spare = new Map(); // what the browser refuses to keep stays here, at least until the page is closed
const watchers = [];

function read(key) {
  if (spare.has(key)) return spare.get(key);
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}
const parse = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
/** text: null removes the entry */
function write(key, text) {
  const before = read(key);
  if (text === before) return;
  spare.delete(key);
  try {
    if (text === null) localStorage.removeItem(PREFIX + key);
    else localStorage.setItem(PREFIX + key, text);
  } catch {
    spare.set(key, text);
  }
  for (const watch of watchers) watch(key, parse(text), parse(before));
}

export const store = {
  get: (key) => parse(read(key)),
  set: (key, value) => write(key, JSON.stringify(value)),
  remove: (key) => write(key, null),
  /** the names of everything that is kept */
  keys() {
    const names = new Set(spare.keys());
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const name = localStorage.key(i);
        if (name.startsWith(PREFIX)) names.add(name.slice(PREFIX.length));
      }
    } catch {
      /* then there is only what was put aside */
    }
    return [...names].filter((key) => read(key) !== null);
  },
  /** will anything be left when the page is closed? Some people forbid that for all pages */
  lasts() {
    try {
      localStorage.setItem(PREFIX + 'try', '1');
      localStorage.removeItem(PREFIX + 'try');
      return true;
    } catch {
      return false;
    }
  },
  /** handler(key, now, before) hears of every change */
  watch: (handler) => watchers.push(handler),
  /** handler(key) hears of what the same game writes in another tab */
  watchOthers: (handler) =>
    globalThis.addEventListener?.('storage', ({ key }) => key?.startsWith(PREFIX) && handler(key.slice(PREFIX.length))),
};

const usual = {
  sound: true,
  volumes: { all: 1, music: 1, animals: 1, sounds: 1 }, // 0..1, where each fader stands
  invert: false,
  quality: 'auto', // how the picture is made, see render/graphics.js. These four and `graphics` stay on this device
  graphics: null, // a mix of one's own
  brightness: 1,
  limit: 0,
  rate: false,
  calm: !!globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches,
  saveFile: false, // a save file is kept up to date by itself
};
const chosen = { ...store.get('prefs') };
/** what the player can change in the pause menu */
export const prefs = { ...usual, ...chosen };
let known = { ...prefs }; // when they were read or saved last. What is something else by now was changed here
/**
 * Only what was really chosen is kept. A setting that nobody touched may still come from a save file. The game may be open in another tab as well, so whatever was
 * chosen there meanwhile stays, unless it was changed here just now
 */
export function savePrefs() {
  Object.assign(chosen, store.get('prefs'));
  for (const key of Object.keys(prefs)) if (prefs[key] !== known[key]) chosen[key] = prefs[key];
  known = { ...prefs };
  store.set('prefs', chosen);
}

const followers = [];
/** What somebody sets in another tab holds here at once. handler(keys) hears which settings have changed */
export const onPrefs = (handler) => followers.push(handler);
const ALONE = 'saveFile'; // each tab has a file of its own, and one without any would hand over a new download at every pause
store.watchOthers((name) => {
  if (name !== 'prefs') return;
  const there = { ...usual, ...store.get('prefs') };
  const isOther = (key) => key !== ALONE && JSON.stringify(there[key]) !== JSON.stringify(prefs[key]);
  const keys = Object.keys(usual).filter(isOther);
  for (const key of keys) known[key] = prefs[key] = there[key];
  if (keys.length) for (const follow of followers) follow(keys);
});
