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

test('a key that is held goes back one step, not all the way', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.evaluate(() => (ui.scene('pause'), ui.menus.show('logbook')));
  for (let i = 0; i < 4; i++) await page.keyboard.down('Escape'); // the first press and what the keyboard repeats
  assert.equal(await page.evaluate(() => ui.menus.open), 'pause');
  await page.keyboard.up('Escape');
  for (let i = 0; i < 4; i++) await page.keyboard.down('KeyP');
  assert.equal(await page.evaluate(() => ui.menus.open), null);
  await page.keyboard.up('KeyP');
});

test('the volumes can be changed with keys and with a gamepad, and M works there too', { skip }, async () => {
  const { page } = desk;
  await page.evaluate(() => (ui.scene('volume'), (ui.state.mode = 'paused')));
  const fader = page.getByRole('slider', { name: 'Music' });
  await fader.focus();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await fader.inputValue(), '95');
  const push = (x) =>
    page.evaluate((x) => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      navigator.getGamepads = () => [{ connected: true, axes: [x, 0, 0, 0], buttons }];
      dispatchEvent(new Event('gamepadconnected'));
    }, x);
  await push(0);
  await wait(page, 100);
  await push(-1);
  await wait(page, 100);
  await push(0);
  assert.equal(await fader.inputValue(), '90');
  assert.deepEqual(await page.evaluate(() => [ui.prefs.volumes.music, document.activeElement.dataset.id]), [0.9, 'music']);
  await page.evaluate(() => ((navigator.getGamepads = () => []), (ui.taps.length = 0)));
  await page.keyboard.press('KeyM');
  await wait(page, 60);
  assert.deepEqual((await read(page)).taps, ['mute']);
  for (const [sound, starts] of [
    [false, true],
    [true, false],
  ]) {
    await page.evaluate((sound) => ((ui.prefs.sound = sound), ui.menus.refresh()), sound); // as main.js does it
    assert.equal((await page.textContent('#volumeRows')).startsWith('The sound is off'), starts);
  }
  await page.evaluate(() => ui.scene('title'));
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

test('phone: the logbook of another voyage begins with its list', { skip }, async () => {
  const { page } = phone;
  const isSeen = () => page.evaluate(() => ['entries', 'entry'].map((id) => !!document.getElementById(id).offsetParent));
  await page.evaluate(() => ui.scene('known'));
  assert.deepEqual(await isSeen(), [false, true]);
  await page.evaluate(() => {
    ui.menus.setVoyage({ id: 'cetus', bodies: [{ id: 'mira', name: 'Mira' }], homes: {}, main: [] }, []);
    ui.menus.show('logbook');
  });
  assert.deepEqual(await isSeen(), [true, false]);
});

test('phone: the way back from an entry of the logbook leads to its list first', { skip }, async () => {
  const { page } = phone;
  const open = () => page.evaluate(() => [ui.menus.open, !!document.getElementById('entries').offsetParent]);
  await page.evaluate(() => ui.scene('known'));
  assert.deepEqual(await open(), ['logbook', false]);
  assert.equal(await page.evaluate(() => ui.menus.goBack()), true); // as the back button of the app does it
  assert.deepEqual(await open(), ['logbook', true]);
  await page.evaluate(() => ui.menus.goBack());
  assert.equal((await open())[0], 'pause');
  await page.evaluate(() => ui.scene('known'));
  await page.tap('#logbook [data-back]');
  assert.equal((await open())[0], 'pause', 'the button at the top leaves the logbook');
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
