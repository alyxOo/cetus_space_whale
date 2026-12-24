// The app around the page, if there is one. On the web there is none, and every wish goes to the browser.
// What an app can do is put into window.app by apps/desktop/preload.cjs and by MainActivity.java in apps/android. What it asks of the page is window.goBack().

/**
 * @typedef {object} App everything may be missing
 * @property {() => void} [quit]
 * @property {(name: string, text: string) => boolean} [save] puts a file into the downloads
 * @property {(on: boolean) => void} [keepAwake] the screen stays on
 */
const app = () => /** @type {App} */ (globalThis.app ?? {});

export const canQuit = () => !!app().quit;
export const quit = () => app().quit?.();
/** an app may bring its own way to save a file, because web views often have none */
export const canSave = () => !!app().save;
export const save = (name, text) => app().save?.(name, text) ?? false;

/** The back button of a phone. step() goes one step back and returns false if there is none, then the app closes */
export const onBack = (step) => Object.assign(globalThis, { goBack: step });

let lock = null;
/** keeps the screen on while the animal swims by itself */
export function keepAwake(on) {
  if (app().keepAwake) return void app().keepAwake(on);
  const release = () => {
    lock?.release();
    lock = null;
  };
  if (!on) return release();
  navigator.wakeLock?.request('screen').then(
    (next) => {
      release();
      lock = next;
    },
    () => {},
  );
}
