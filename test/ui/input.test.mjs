// Presses real keys, mouse buttons, fingers and a pretended gamepad, and checks that nothing blocks anything else.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, test } from 'node:test';
import { createPage, open, takeSlot } from './page.mjs';

const skip = !fs.existsSync('/usr/bin/google-chrome') && 'needs Chrome';
let desk;
let phone;
const problems = [];

/** what the game would read right now, and the taps since the last time */
const read = (page) =>
  page.evaluate(() => {
    const { steer, sing, fast, roll, device, lead } = ui.input;
    const finger = ui.input.takeFinger();
    const at = finger && [Math.round(finger.x * innerWidth), Math.round(finger.y * innerHeight)];
    return { x: +steer.x.toFixed(2), y: +steer.y.toFixed(2), sing, fast, roll, device, lead, finger: at, taps: ui.taps.splice(0) };
  });
const wait = (page, ms) => page.waitForTimeout(ms);
const swim = (page) =>
  page.evaluate(() => {
    ui.state.auto = false;
    ui.prefs.invert = false;
    ui.scene('full');
    ui.taps.length = 0;
  });

before(async () => {
  if (skip) return;
  await takeSlot();
  const html = await createPage();
  desk = await open(html, { size: [1200, 700], problems });
  phone = await open(html, { size: [390, 844], touch: true, problems });
});
after(async () => {
  await desk?.browser.close();
  await phone?.browser.close();
  assert.deepEqual(problems, []);
});

test('W dives and S climbs, and the setting flips it', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.keyboard.down('KeyW');
  assert.deepEqual([(await read(page)).x, (await read(page)).y], [0, -1]);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('ArrowDown');
  await page.keyboard.down('KeyD');
  const both = await read(page);
  assert.ok(both.x > 0.6 && both.y > 0.6, JSON.stringify(both));
  await page.keyboard.up('KeyD');
  await page.evaluate(() => (ui.prefs.invert = true));
  assert.equal((await read(page)).y, -1);
  await page.keyboard.up('ArrowDown');
  assert.equal((await read(page)).y, 0);
});

test('a short press calls, a long one sings', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.keyboard.press('Space', { delay: 70 });
  await wait(page, 60);
  let now = await read(page);
  assert.ok(now.taps.includes('call') && !now.sing);
  await page.keyboard.down('Space');
  await wait(page, 380);
  now = await read(page);
  assert.ok(now.sing && !now.taps.includes('call'));
  await page.keyboard.up('Space');
  await wait(page, 60);
  now = await read(page);
  assert.ok(!now.sing && !now.taps.includes('call'));
});

test('keys: steer, sing, roll and swim fast at the same time', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  for (const key of ['KeyW', 'KeyD', 'Space', 'ShiftLeft', 'KeyE']) await page.keyboard.down(key);
  await wait(page, 330);
  const now = await read(page);
  assert.ok(now.x > 0.6 && now.y < -0.6 && now.sing && now.fast && now.roll === 1, JSON.stringify(now));
  assert.deepEqual(now.taps, ['rollRight']);
  for (const key of ['KeyW', 'KeyD', 'Space', 'ShiftLeft', 'KeyE']) await page.keyboard.up(key);
  const rest = await read(page);
  assert.deepEqual([rest.x, rest.y, rest.sing, rest.fast, rest.roll], [0, 0, false, false, 0]);
});

test('mouse: both buttons together, while it steers', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.mouse.move(600, 350);
  await page.mouse.move(850, 350, { steps: 6 });
  await page.mouse.down({ button: 'left' });
  await page.mouse.down({ button: 'right' });
  await wait(page, 330);
  let now = await read(page);
  assert.ok(now.x > 0.5 && now.sing && now.fast && now.device === 'mouse', JSON.stringify(now));
  await page.mouse.up({ button: 'left' });
  now = await read(page);
  assert.ok(!now.sing && now.fast, JSON.stringify(now));
  await page.mouse.move(600, 100, { steps: 4 });
  now = await read(page);
  assert.ok(now.fast && now.y > 0.5, JSON.stringify(now));
  await page.mouse.up({ button: 'right' });
  assert.equal((await read(page)).fast, false);
});

test('keys keep steering while the mouse sings', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.mouse.move(1000, 350);
  await page.keyboard.down('KeyA');
  await page.mouse.down();
  await wait(page, 330);
  const now = await read(page);
  assert.ok(now.x === -1 && now.sing, JSON.stringify(now));
  await page.mouse.up();
  await page.keyboard.up('KeyA');
});

test('single keys, and no reaction to browser shortcuts', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  for (const key of ['KeyT', 'KeyM', 'KeyF', 'KeyQ', 'KeyP']) await page.keyboard.press(key);
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, ['auto', 'mute', 'fullscreen', 'rollLeft', 'pause']);
  await page.keyboard.press('Control+KeyM');
  await page.keyboard.press('Alt+KeyT');
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, []);
});

test('losing the window lets go of everything', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  for (const key of ['KeyW', 'Space', 'ShiftLeft']) await page.keyboard.down(key);
  await wait(page, 300);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  const now = await read(page);
  assert.deepEqual([now.y, now.sing, now.fast], [0, false, false]);
  for (const key of ['KeyW', 'Space', 'ShiftLeft']) await page.keyboard.up(key);
});

test('a button on the display does not catch the space bar afterwards', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.click('[data-tap="auto"]');
  await wait(page, 50);
  assert.deepEqual((await read(page)).taps, ['auto']);
  await page.keyboard.press('Space', { delay: 60 });
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, ['call']);
});

test('steering takes over from the autopilot', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.evaluate(() => (ui.state.auto = true));
  await page.keyboard.press('Space', { delay: 60 });
  await wait(page, 50);
  assert.deepEqual((await read(page)).taps, ['call']);
  await page.keyboard.press('KeyA');
  await wait(page, 50);
  assert.deepEqual((await read(page)).taps, ['steer']);
});

test('menus work with keys alone, and Escape does not pause again', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.evaluate(() => ui.scene('pause'));
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => ui.menus.open), 'logbook');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => ui.menus.open), 'pause');
  await page.keyboard.press('Escape');
  await wait(page, 50);
  assert.equal(await page.evaluate(() => ui.menus.open), null);
  assert.equal(await page.evaluate(() => ui.state.mode), 'play');
  assert.deepEqual((await read(page)).taps, []);
  await page.evaluate(() => ui.scene('pause'));
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
  assert.ok(await page.evaluate(() => !!document.activeElement.closest('#pause')));
});

test('a number leads to an endless sky', { skip }, async () => {
  const { page } = desk;
  await page.evaluate(() => ((ui.state.mode = 'title'), (ui.events.length = 0), ui.scene('voyages')));
  await page.fill('#skyNumber', '48213');
  await page.press('#skyNumber', 'Enter');
  assert.equal(await page.evaluate(() => ui.menus.open), 'title');
  assert.equal(await page.textContent('#pickVoyage b'), 'Sky 48213');
  await page.click('#watch');
  const [[name, wish]] = await page.evaluate(() => ui.events);
  assert.deepEqual([name, wish], ['start', { voyage: 'endless', seed: 48213, species: 'humpback', auto: true, fresh: false }]);
});

test('gamepad: everything at once, with the standard layout', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  const pad = (axes, down) =>
    page.evaluate(
      ([axes, down]) => {
        const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
        navigator.getGamepads = () => [{ connected: true, axes: [...axes, 0, 0], buttons }];
      },
      [axes, down],
    );
  await pad([0.9, -0.9], [0, 5, 7]);
  await wait(page, 380);
  let now = await read(page);
  assert.ok(now.x > 0.5 && now.y < -0.5 && now.sing && now.fast && now.roll === 1 && now.device === 'gamepad', JSON.stringify(now));
  await pad([0, 0], [3, 9]);
  await wait(page, 80);
  now = await read(page);
  assert.ok(now.taps.includes('auto') && now.taps.includes('pause') && !now.sing && !now.fast, JSON.stringify(now));
  await page.evaluate(() => (navigator.getGamepads = () => []));
});

/** a hand on the glass of the phone. Every finger has a number, places are in pixels */
async function createHand(page) {
  const glass = await page.context().newCDPSession(page);
  const fingers = new Map();
  const touch = (type, ids) =>
    glass.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: ids.map((id) => ({ id, x: Math.round(fingers.get(id)[0]), y: Math.round(fingers.get(id)[1]) })),
    });
  return {
    down: (id, place) => (fingers.set(id, place), touch('touchStart', [...fingers.keys()])),
    move: (id, place) => (fingers.set(id, place), touch('touchMove', [...fingers.keys()])),
    /** Chrome lifts the fingers that are named here, the others stay */
    async up(id) {
      await touch('touchEnd', [id]);
      fingers.delete(id);
    },
  };
}
const middleOf = (page, selector) =>
  page.evaluate((selector) => {
    const { left, top, width, height } = document.querySelector(selector).getBoundingClientRect();
    return [left + width / 2, top + height / 2];
  }, selector);

test('touch: one finger points at a place while others sing, swim fast and roll', { skip }, async () => {
  const { page } = phone;
  await swim(page);
  const hand = await createHand(page);
  await hand.down(1, [100, 400]);
  let now = await read(page);
  assert.deepEqual([now.finger, now.lead, now.device], [[100, 400], 'touch', 'touch']);
  await hand.move(1, [150, 350]);
  now = await read(page);
  assert.deepEqual(now.finger, [150, 350], 'the place follows the finger');
  assert.deepEqual([now.x, now.y], [0, 0], 'it is no stick');
  for (const [i, action] of ['sing', 'fast', 'rollLeft'].entries()) await hand.down(i + 2, await middleOf(page, `[data-hold="${action}"]`));
  await wait(page, 330);
  now = await read(page);
  assert.deepEqual([now.sing, now.fast, now.roll, now.finger], [true, true, -1, [150, 350]], JSON.stringify(now));
  assert.deepEqual(now.taps, ['rollLeft']);
  await hand.up(2);
  await wait(page, 60);
  now = await read(page);
  assert.deepEqual([now.sing, now.fast, now.roll, now.finger], [false, true, -1, [150, 350]], 'only the song ends');
  await hand.move(1, [160, 340]);
  await hand.up(1);
  await wait(page, 60);
  now = await read(page);
  assert.deepEqual([now.fast, now.roll, now.finger], [true, -1, null], 'the buttons are still held');
  await hand.up(3);
  await hand.up(4);
  await wait(page, 60);
  now = await read(page);
  assert.deepEqual([now.sing, now.fast, now.roll, now.finger, now.taps], [false, false, 0, null, []]);
});

test('touch: even the shortest tap on the picture is told, and only once', { skip }, async () => {
  const { page } = phone;
  await swim(page);
  await page.touchscreen.tap(200, 300);
  assert.deepEqual((await read(page)).finger, [200, 300]);
  assert.equal((await read(page)).finger, null);
});

test('touch: a second finger on the picture does not drag the first one away', { skip }, async () => {
  const { page } = phone;
  await swim(page);
  const hand = await createHand(page);
  await hand.down(1, [100, 300]);
  await hand.down(2, [300, 500]);
  await hand.move(2, [310, 510]);
  assert.deepEqual((await read(page)).finger, [100, 300]);
  await hand.up(2);
  assert.deepEqual((await read(page)).finger, [100, 300]);
  await hand.up(1);
  assert.equal((await read(page)).finger, null);
});

test('touch: a finger takes over from the autopilot, buttons do not', { skip }, async () => {
  const { page } = phone;
  await swim(page);
  await page.evaluate(() => (ui.state.auto = true));
  await page.touchscreen.tap(200, 300);
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, ['steer']);
  await swim(page);
  await page.tap('[data-hold="sing"]');
  await page.tap('[data-tap="pause"]');
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, ['call', 'pause']);
});

test('touch: losing the window lets go of the finger too', { skip }, async () => {
  const { page } = phone;
  await swim(page);
  const hand = await createHand(page);
  await hand.down(1, [100, 300]);
  assert.deepEqual((await read(page)).finger, [100, 300]);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  assert.equal((await read(page)).finger, null);
  await hand.up(1);
});
