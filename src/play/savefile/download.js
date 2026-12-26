// A new file among the downloads of the player, in every browser that has no better way, and in an app that brings its own.
import { canSave, save } from '../host.js';
import { FILE_NAME } from './format.js';

/** A frame can be forbidden to download, and then a file vanishes without a word. null: there is no way to know */
export function mayDownload() {
  if (self === top || canSave()) return true;
  const frame = /** @type {HTMLIFrameElement | null} */ (frameElement);
  if (frame) return !frame.hasAttribute('sandbox') || frame.sandbox.contains('allow-downloads');
  // a page without an origin sits in a sandbox, and one with window.claude in an artifact, which swallows every download
  return origin === 'null' || globalThis.claude ? false : null;
}
/** Returns whether it certainly arrives, and throws where it certainly does not */
export function handOver(text) {
  const isSure = mayDownload();
  if (isSure === false) throw new Error('downloads are forbidden here');
  if (canSave()) {
    // where other files have this name, Android puts a number behind it, but only up to 32. With the time in its name there is room for any number
    const time = new Date().toISOString().slice(0, 19).replaceAll(':', '');
    const names = [FILE_NAME, FILE_NAME.replace('.json', `-${time}.json`)];
    if (!names.some((name) => save(name, text))) throw new Error('the app could not write the file');
    return true;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = FILE_NAME;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  return !!isSure;
}
