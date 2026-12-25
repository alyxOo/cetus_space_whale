// Presses real keys, mouse buttons, fingers and a pretended gamepad, and checks that nothing blocks anything else.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { BROWSER, isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

let desk;
let phone;
const problems = [];

/** what the game would read right now, and the taps since the last time */
const read = (page) =>
  page.evaluate(() => {
    const { steer, sing, fast, roll, device, lead, steering } = ui.input;
    const pixels = (spot) => spot && [Math.round(spot.x * innerWidth), Math.round(spot.y * innerHeight)];
    return {
      ...{ x: +steer.x.toFixed(2), y: +steer.y.toFixed(2), sing, fast, roll, device, lead, steering },
      finger: pixels(ui.input.takeFinger()),
      click: pixels(ui.input.takeClick()),
      look: ui.input.takeLook(),
      taps: ui.taps.splice(0),
    };
  });
/** so long, and until the page has drawn twice after it: what a hand does is told with the next picture */
async function wait(page, ms) {
  await page.waitForTimeout(ms);
  await page.evaluate(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go))));
}
const swim = (page) =>
  page.evaluate(() => {
    ui.state.auto = false;
    ui.prefs.invert = false;
    ui.scene('full');
    ui.input.takeTaps(); // what the test before has left, and not told yet
    ui.taps.length = 0;
  });

before(async () => {
  if (skip) return;
  await claimSlot();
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

test('the mouse never steers: a click marks a place, dragging turns the camera, the wheel brings it closer', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.mouse.move(300, 200);
  await page.mouse.move(850, 350, { steps: 6 });
  let now = await read(page);
  assert.deepEqual([now.x, now.y, now.steering, now.click], [0, 0, false, null], 'moving it does nothing');
  assert.deepEqual([now.look.x, now.look.y, now.look.zoom], [0, 0, 1]);
  await page.mouse.click(850, 350);
  now = await read(page);
  assert.deepEqual(now.click, [850, 350]);
  assert.deepEqual([now.sing, now.fast, now.taps, now.device], [false, false, [], 'keys']);
  assert.equal((await read(page)).click, null, 'told once');
  for (const button of ['left', 'right']) {
    await page.mouse.down({ button });
    await page.mouse.move(950, 310, { steps: 5 });
    now = await read(page);
    assert.ok(now.look.held && now.look.x > 0.3 && now.look.y < -0.1, `${button} ${JSON.stringify(now.look)}`);
    await page.mouse.up({ button });
    now = await read(page);
    assert.deepEqual([now.look.held, now.click], [false, null], 'a drag is no click');
    await page.mouse.move(850, 350);
  }
  await page.mouse.wheel(0, 300);
  await wait(page, 60);
  assert.ok((await read(page)).look.zoom > 1.2, 'away');
  await page.mouse.wheel(0, -300);
  await wait(page, 60);
  assert.ok((await read(page)).look.zoom < 0.8, 'and closer');
});

test('two mouse buttons at once do not leave the camera hanging on the mouse', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.mouse.move(500, 300);
  for (const button of ['left', 'right']) await page.mouse.down({ button });
  for (const button of ['left', 'right']) await page.mouse.up({ button });
  assert.equal((await read(page)).click, null, 'that is no click');
  await page.mouse.move(700, 300, { steps: 4 });
  const { look } = await read(page);
  assert.deepEqual([look.x, look.held], [0, false]);
});

test('keys keep steering while the mouse turns the camera', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.mouse.move(1000, 350);
  await page.keyboard.down('KeyA');
  await page.mouse.down();
  await page.mouse.move(900, 350, { steps: 4 });
  const now = await read(page);
  assert.ok(now.x === -1 && now.steering && now.look.x < -0.3, JSON.stringify(now));
  await page.mouse.up();
  await page.keyboard.up('KeyA');
});

test('single keys, and no reaction to browser shortcuts', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  for (const key of ['KeyT', 'KeyC', 'KeyM', 'KeyF', 'KeyQ', 'KeyP']) await page.keyboard.press(key);
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, ['auto', 'camera', 'mute', 'fullscreen', 'rollLeft', 'pause']);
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

test('a key that is still down steers again after a finger has tapped', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.keyboard.down('KeyW');
  await page.evaluate(() => {
    const touch = { pointerId: 7, pointerType: 'touch', clientX: 300, clientY: 300, bubbles: true };
    for (const type of ['pointerdown', 'pointerup']) document.getElementById('view').dispatchEvent(new PointerEvent(type, touch));
  });
  const now = await read(page);
  assert.deepEqual([now.finger, now.lead], [[300, 300], 'touch']);
  assert.equal(now.y, -1);
  await page.keyboard.up('KeyW');
  assert.equal((await read(page)).y, 0);
});

test('a place that steers or rolls does so on every layout, wherever the letters M and F stand', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  const press = (code, key) => page.evaluate((what) => dispatchEvent(new KeyboardEvent('keydown', what)), { code, key });
  const letGo = (code) => page.evaluate((code) => dispatchEvent(new KeyboardEvent('keyup', { code })), code);
  await press('KeyE', 'f'); // Colemak
  await press('KeyY', 'f'); // Dvorak
  await press('Semicolon', 'm'); // French
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, ['rollRight', 'fullscreen', 'mute']);
  await letGo('KeyE');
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

test('gamepad: everything at once, with the standard layout', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  const pad = (axes, down) =>
    page.evaluate(
      ([axes, down]) => {
        const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
        navigator.getGamepads = () => [{ connected: true, mapping: 'standard', axes: [...axes, 0, 0].slice(0, 4), buttons }];
      },
      [axes, down],
    );
  await pad([0.9, -0.9], [0, 5, 7]);
  await wait(page, 380);
  let now = await read(page);
  assert.ok(now.x > 0.5 && now.y < -0.5 && now.sing && now.fast && now.roll === 1 && now.device === 'gamepad', JSON.stringify(now));
  await pad([0, 0, 0.8, 0], [3, 9]);
  await wait(page, 80);
  now = await read(page);
  assert.ok(now.taps.includes('auto') && now.taps.includes('pause') && !now.sing && !now.fast, JSON.stringify(now));
  assert.ok(now.look.x > 0 && now.x === 0, 'the right stick turns the camera');
  await page.evaluate(() => (navigator.getGamepads = () => []));
});

const oneFinger = skip || (BROWSER !== 'chrome' && 'only Chrome can be touched with several fingers from here');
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

test('touch: one finger points at a place while others sing, swim fast and roll', { skip: oneFinger }, async () => {
  const { page } = phone;
  await swim(page);
  const hand = await createHand(page);
  await hand.down(1, [100, 400]);
  await wait(page, 130); // in the first moment a second finger could still come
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

test('touch: two fingers turn the camera and swim nowhere', { skip: oneFinger }, async () => {
  const { page } = phone;
  await swim(page);
  await page.evaluate(() => (ui.state.auto = true));
  const hand = await createHand(page);
  await hand.down(1, [100, 300]);
  await hand.down(2, [300, 500]);
  await wait(page, 130);
  await hand.move(1, [160, 300]);
  await hand.move(2, [360, 500]);
  await wait(page, 60); // Chrome hands over moves with the next picture
  let now = await read(page);
  assert.deepEqual([now.finger, now.taps], [null, []], 'the autopilot goes on');
  assert.ok(now.look.x > 0.3 && Math.abs(now.look.y) < 0.01 && Math.abs(now.look.zoom - 1) < 0.02, JSON.stringify(now.look));
  await hand.move(2, [210, 350]);
  await wait(page, 60);
  now = await read(page);
  assert.ok(now.look.zoom > 2, 'closer together is farther away');
  await hand.up(2);
  await hand.move(1, [170, 310]);
  assert.equal((await read(page)).finger, null, 'the one that is left does not swim either');
  await hand.up(1);
  await page.touchscreen.tap(200, 300);
  assert.deepEqual((await read(page)).finger, [200, 300], 'the next one does');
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

test('phone: the news does not lie over the name of a world', { skip }, async () => {
  const { page } = phone;
  await swim(page);
  const name = () => page.evaluate(() => getComputedStyle(document.querySelector('#target p')).opacity);
  const boxOf = (selector) => page.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().toJSON(), selector);
  await page.evaluate(() => {
    ui.hud.forget();
    Object.assign(ui.view.target, { x: 0, y: 0.74, behind: false }); // high up, where the news stands
  });
  await wait(page, 500);
  assert.equal(await name(), '1');
  await page.evaluate(() => ui.hud.say('Diphda is asleep. Sing to it', 30));
  await wait(page, 500);
  const [news, plate] = [await boxOf('#news'), await boxOf('#target p')];
  assert.ok(news.top < plate.bottom && plate.top < news.bottom, `they would touch: ${JSON.stringify([news, plate])}`);
  assert.equal(await name(), '0');
  await page.evaluate(() => (ui.view.target.y = 0));
  await wait(page, 500);
  assert.equal(await name(), '1', 'farther down there is room for both');
  await page.evaluate(() => ui.hud.forget());
});

test('an arrow at the top edge stands below a lesson, not under it', { skip }, async () => {
  // on a small window and on a phone. A large screen has room for both
  await desk.page.setViewportSize({ width: 960, height: 540 });
  for (const { page } of [desk, phone]) {
    await swim(page);
    const boxOf = (selector) => page.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().toJSON(), selector);
    await page.evaluate(() => {
      ui.hud.forget();
      Object.assign(ui.view.target, { x: 0, y: 1.4, behind: false });
    });
    await wait(page, 700);
    const alone = await boxOf('#target .arrow');
    await page.evaluate(() => ui.hud.teach('dive'));
    await wait(page, 1600);
    const [lesson, arrow] = [await boxOf('#lesson'), await boxOf('#target .arrow')];
    assert.ok(alone.top < lesson.bottom, `they would touch: ${JSON.stringify([alone, lesson])}`);
    assert.ok(arrow.top >= lesson.bottom, `it lies over the arrow: ${JSON.stringify([arrow, lesson])}`);
    await page.evaluate(() => {
      ui.hud.forget();
      Object.assign(ui.view.target, { x: 0, y: 0 });
    });
  }
  await desk.page.setViewportSize({ width: 1200, height: 700 });
});

test('a marker keeps off the names of those who swim with you', { skip }, async () => {
  const { page } = desk;
  const boxOf = (selector) => page.evaluate((selector) => document.querySelector(selector).getBoundingClientRect().toJSON(), selector);
  const companions = ['humpback', 'orca', 'dolphin'].map((species) => ({ species, name: 'Your ' + species }));
  const places = { 'at the left edge': [-1.6, -0.55], 'at the bottom edge': [-1.1, -2], 'in the picture': [-0.78, -0.42] };
  for (const [width, height] of [
    [960, 540],
    [1200, 700],
  ]) {
    await page.setViewportSize({ width, height });
    await swim(page);
    for (const [where, [x, y]] of Object.entries(places)) {
      await page.evaluate(({ companions, x, y }) => {
        ui.hud.forget();
        ui.view.companions = companions;
        Object.assign(ui.view.target, { x, y, behind: false });
      }, { companions, x, y }); // prettier-ignore
      await wait(page, 1200);
      const [words, company] = [await boxOf('#target p'), await boxOf('#company')];
      const isClear =
        words.right <= company.left || words.left >= company.right || words.bottom <= company.top || words.top >= company.bottom;
      assert.ok(isClear, `${where}, ${width}: ${JSON.stringify([words, company])}`);
    }
  }
  await page.evaluate(() => Object.assign(ui.view.target, { x: 0, y: 0 }));
  await page.setViewportSize({ width: 1200, height: 700 });
});

test('touch: losing the window lets go of the finger too', { skip: oneFinger }, async () => {
  const { page } = phone;
  await swim(page);
  const hand = await createHand(page);
  await hand.down(1, [100, 300]);
  await wait(page, 130);
  assert.deepEqual((await read(page)).finger, [100, 300]);
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  assert.equal((await read(page)).finger, null);
  await hand.up(1);
});
