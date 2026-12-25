// The screen stays on while the animal swims by itself, in a browser and in an app that brings its own way.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { keepAwake } from '../src/play/host.js';

const settle = () => new Promise((go) => setImmediate(go));
/** a browser that hands out locks for the screen. answer() gives what was asked for */
function openBrowser() {
  const screen = { asked: 0, held: 0, answer: () => {} };
  const request = () =>
    new Promise((give) => {
      screen.asked++;
      screen.answer = () => {
        screen.held++;
        give({ release: () => screen.held-- });
        return settle();
      };
    });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { wakeLock: { request } } });
  return screen;
}
afterEach(() => {
  keepAwake(false);
  delete globalThis.app;
});

test('it asks once, however often it is told, and lets go again', async () => {
  const screen = openBrowser();
  for (let i = 0; i < 5; i++) keepAwake(true);
  await screen.answer();
  assert.deepEqual([screen.asked, screen.held], [1, 1]);
  for (let i = 0; i < 5; i++) keepAwake(false);
  assert.equal(screen.held, 0);
  keepAwake(true); // after a pause
  await screen.answer();
  assert.deepEqual([screen.asked, screen.held], [2, 1]);
});

test('switched off before the browser has answered, the screen may go dark', async () => {
  const screen = openBrowser();
  keepAwake(true);
  keepAwake(false);
  await screen.answer();
  assert.equal(screen.held, 0);
});

test('an app hears only of changes', () => {
  const heard = [];
  globalThis.app = { keepAwake: (on) => heard.push(on) };
  for (const on of [false, true, true, false, false]) keepAwake(on);
  assert.deepEqual(heard, [true, false]);
});

test('a browser without locks, or one that refuses, does not mind', async () => {
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {} });
  keepAwake(true);
  keepAwake(false);
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { wakeLock: { request: () => Promise.reject(new DOMException('battery', 'NotAllowedError')) } },
  });
  keepAwake(true);
  await settle();
});
