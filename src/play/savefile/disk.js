// One file on the disk of the player that is written again and again. Chrome and Edge can do that, once the player has chosen a place for it.
import { prefs } from '../../core/store.js';
import { texts } from '../../data/texts.js';
import { FILE_NAME, pack, read } from './format.js';
import { collect } from './kept.js';
import { hasMore } from './merge.js';
import { forget, recall, remember } from './shelf.js';

const WRITE_EVERY = 20000; // milliseconds between two writes, unless something great happens

/** Asks where the file should live. null: the player changed their mind. undefined: this browser has no such dialog or forbids it here */
export async function pickPlace() {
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

/**
 * @param {object} listeners
 * @param {() => void} listeners.show there is something new to say about the file
 * @param {() => void} listeners.onWritten everything there is stands in the file now
 * @param {() => void} listeners.onLost the file cannot be reached any more
 * @param {(entries: import('./check.js').Entries) => void} listeners.onFound somebody else has written more into it than there is here
 */
export function createDiskFile({ show, onWritten, onLost, onFound }) {
  /**
   * none: there is no file. open: it is kept up to date. locked: the browser wants a click before it gives the file back. asking: it waits for the answer
   * @type {'none' | 'open' | 'locked' | 'asking'}
   */
  let status = 'none';
  let handle = null; // the file, as the browser gives it to a page
  let stamp = ''; // the date in it when it was written from here
  let written = ''; // what was in it then
  const earlier = prefs.saveFile ? recall() : null; // the file of the last visit

  function lock() {
    status = 'locked';
    show();
  }
  function lose() {
    status = 'none';
    onLost();
    show();
  }

  /* ---- writing ---- */
  let isWriting = false;
  let again = false; // something changed while it was written
  let lastWrite = 0;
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
    if (status !== 'open') return;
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
          onWritten();
        }
      } catch {
        if (isWanted()) lose();
      }
    } else if (isWanted()) lock();
    isWriting = false;
    if (!again) return;
    again = false;
    plan(0);
  }

  /* ---- getting it back ---- */
  /** The browser allows the file again. If somebody else has written into it, for example the same game on another computer, that comes first */
  async function connect() {
    const file = handle;
    /** @type {import('./format.js').Save} */
    let save = {};
    try {
      save = await read(await file.getFile());
    } catch (error) {
      // if it is only gone, the next write brings it back. Else it may hold something, and nobody may overwrite that unread
      if (error.name !== 'NotFoundError') throw error;
    }
    if (file !== handle) return;
    // another computer may already have a newer game, and this one cannot read what that has written
    if (save.problem === 'newer') throw new Error('a save of a newer version');
    const { entries, date } = save;
    if (entries) {
      written = JSON.stringify(entries);
      delete entries.prefs; // settings belong to the other computer
      if (date !== stamp && hasMore(entries, collect())) onFound(entries);
    }
    status = 'open';
    plan(0);
    show();
  }
  /** Only a click may ask the browser for the file. Nobody waits for the answer, so the game starts meanwhile */
  async function unlock() {
    if (status !== 'locked') return;
    status = 'asking';
    const file = handle;
    let answer;
    try {
      answer = await file.requestPermission({ mode: 'readwrite' });
      if (file !== handle) return; // switched off meanwhile
      if (answer === 'granted') await connect();
      else lose();
    } catch (error) {
      // a press on a gamepad is no click for some browsers, then the next one counts
      if (!answer && error.name === 'SecurityError') lock();
      else lose();
    }
  }

  return {
    get name() {
      return handle.name;
    },
    get isOpen() {
      return status === 'open';
    },
    /** there is a file, although it may wait for a click */
    get isInUse() {
      return status !== 'none';
    },
    /** from now on this one. Nothing is written yet. place: what pickPlace() has found */
    use(place) {
      [status, handle, written] = ['open', place, ''];
    },
    letGo() {
      [status, handle] = ['none', null];
      forget();
    },
    /** goes on with the file of the last visit */
    async reopen() {
      const kept = await earlier;
      if (!kept || !prefs.saveFile || handle) return;
      ({ handle, stamp } = kept);
      try {
        if (await isAllowed(handle)) await connect();
        else lock();
      } catch {
        lose();
      }
    },
    unlock,
    write,
    /** something has changed. A great thing is written at once, everything else has time */
    changed(isGreat) {
      if (status === 'open') plan(isGreat ? 0 : lastWrite + WRITE_EVERY - Date.now());
    },
  };
}
