// The save file: everything the game keeps as one small file, for a browser that forgets or a device that changes.
// Here is decided in which way it gets out, and what the row in the settings says about it. The ways themselves and the format stand in savefile/.
import { prefs, store } from '../core/store.js';
import { texts } from '../data/texts.js';
import { canSave } from './host.js';
import { createHost } from './savefile/artifact.js';
import { isEntry } from './savefile/check.js';
import { createDiskFile, pickPlace } from './savefile/disk.js';
import { handOver, mayDownload } from './savefile/download.js';
import { pack, packLine, read } from './savefile/format.js';
import { collect, debt, owe, paid } from './savefile/kept.js';
import { createLoader } from './savefile/load.js';
import { hasMore, tally, weight } from './savefile/merge.js';

export { pack, unpack } from './savefile/format.js';

const DOWNLOAD_EVERY = 120000; // milliseconds between two files that are handed over by themselves

/**
 * Keeps a save file up to date by itself if the player wants that, in the best way that the browser allows: one file on the disk, new downloads,
 * files from the host of an artifact, or text to copy
 * @param {object} menus
 * @param {() => void} menus.show the row in the settings has something new to say
 * @param {() => void} menus.restored a save was loaded
 * @param {(key: string, value: any) => void} menus.change sets one of the prefs
 */
export function createSaveFile({ show, restored, change }) {
  const words = texts.save;
  let news = ''; // what has just happened
  let trouble = mayDownload() === false ? words.cannot : ''; // why the save is offered as text
  const isStuck = () => trouble === words.cannot;
  let finds = 0; // how often something happened that a player would miss
  const take = createLoader({ change, restored });

  let isLost = false; // there was a file on the disk, but it cannot be reached
  const file = createDiskFile({
    show,
    onWritten: () => owe(false),
    /** the next best way are downloads */
    onLost() {
      isLost = true;
      owe(hasMore(collect()));
    },
    onFound(entries) {
      take(entries);
      news = words.loaded(tally(entries));
    },
  });
  store.watch((key, now, before) => {
    if (!isEntry(key)) return;
    const importance = weight(key, now, before);
    if (importance) {
      finds++;
      owe(true);
    }
    file.changed(importance === 2);
  });

  /* ---- one new file after the other ---- */
  const host = createHost(() => {
    trouble = '';
    if (news === words.cannot) news = '';
    show();
  });
  /** byItself: nobody has pressed the button for it */
  function download(byItself = false) {
    if (host.isHere) return askHost(byItself);
    try {
      const isSure = handOver(pack(collect()));
      paid();
      news = isSure ? words.saved : words.unsure;
      if (!isSure) trouble = words.unsure;
    } catch {
      news = trouble = words.cannot;
      if (prefs.saveFile && !file.isInUse) change('saveFile', false);
    }
    show();
  }
  function askHost(byItself) {
    const known = finds;
    host.offer(pack(collect()), (answer) => {
      if (answer === 'saved') {
        paid(finds !== known);
        news = words.saved;
      } else if (answer === 'declined') {
        news = byItself ? words.offNow : words.notSaved;
        if (byItself) change('saveFile', false); // or the next pause would ask again
      } else if (answer === 'rate_limited') {
        if (!byItself) news = words.tooSoon; // else the next good moment tries again
      } else news = trouble = words.cannot; // the wish stays, because it may work again at the next visit
      show();
    });
  }

  /** a good moment for a file: the player has paused, left or finished a voyage */
  function moment() {
    if (file.isInUse) return file.changed(true);
    const { at, owed } = debt();
    const isTime = Math.abs(Date.now() - at) >= DOWNLOAD_EVERY; // a clock can also be set back
    if (prefs.saveFile && owed && isTime && !isStuck()) download(true);
  }

  return {
    /** one sentence for the row in the settings */
    get note() {
      if (news || trouble) return news || trouble;
      if (!prefs.saveFile) return store.lasts() ? words.off : words.forgets;
      if (!file.isInUse) return isLost ? words.lost : words.inDownloads;
      return file.isOpen ? words.inFile(file.name) : words.asks;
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
      return trouble ? packLine(collect()) : null;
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
      return !!globalThis.showSaveFilePicker && self === top && !canSave() && !prefs.saveFile && !hasMore(collect());
    },
    download: () => download(),
    /** the switch. Call it right in the click, or the browser does not open its dialog */
    async turn(on) {
      news = '';
      isLost = false;
      if (!on) {
        file.letGo();
        change('saveFile', false);
        return show();
      }
      if (prefs.saveFile && file.isInUse) return file.unlock(); // there is a file already
      const place = host.isHere || canSave() ? undefined : await pickPlace(); // both have a way of their own
      // whoever only looked for a new place goes on with downloads
      if (place === null) news = prefs.saveFile ? '' : words.noPlace;
      else if (place) {
        trouble = '';
        file.use(place);
        change('saveFile', true);
        await file.write();
      } else if (isStuck()) news = trouble;
      else {
        change('saveFile', true);
        moment();
      }
      show();
    },
    /** source: a File or a text */
    async load(source) {
      /** @type {import('./savefile/format.js').Save} */
      const { problem, entries } = await read(source).catch(() => ({ problem: 'broken' }));
      if (problem) news = words[problem];
      else {
        take(entries, true);
        news = words.loaded(tally(entries));
      }
      show();
    },
    moment,
    /** the title is there for the first time: goes on with the file of the last visit */
    begin: () => file.reopen(),
    /** a click on a start button */
    started: () => file.unlock(),
  };
}
