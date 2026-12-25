// Walks through the menus with keys, a mouse, fingers and a pretended gamepad.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

let desk;
let phone;
const problems = [];

/** so long, and until the page has drawn twice after it: what a hand does is told with the next picture */
async function wait(page, ms) {
  await page.waitForTimeout(ms);
  await page.evaluate(() => new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(go))));
}
/** what was tapped since the last time */
const taps = (page) => page.evaluate(() => ui.taps.splice(0));
const swim = (page) =>
  page.evaluate(() => {
    ui.state.auto = false;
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

test('menus work with keys alone, and Escape does not pause again', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.evaluate(() => ui.scene('pause'));
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => ui.menus.open), 'logbook');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => ui.menus.open), 'pause');
  await page.keyboard.press('Escape');
  await wait(page, 50);
  assert.equal(await page.evaluate(() => ui.menus.open), null);
  assert.equal(await page.evaluate(() => ui.state.mode), 'play');
  assert.deepEqual(await taps(page), []);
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
  assert.deepEqual(await taps(page), ['mute']);
  for (const [sound, starts] of [
    [false, true],
    [true, false],
  ]) {
    await page.evaluate((sound) => ((ui.prefs.sound = sound), ui.menus.refresh()), sound); // as main.js does it
    assert.equal((await page.textContent('#settingsPage .note')).startsWith('The sound is off'), starts);
  }
  await page.evaluate(() => ui.scene('title'));
});

test('the mouse takes the mark of a list along, and the shoulder buttons turn the pages of the settings', { skip }, async () => {
  const { page } = desk;
  await swim(page);
  await page.evaluate(() => ui.scene('pause'));
  const marked = () => page.evaluate(() => document.activeElement.textContent);
  assert.equal(await marked(), 'Keep swimming');
  await page.hover('#pause [data-show="settings"]');
  assert.equal(await marked(), 'Settings');
  await page.keyboard.press('Enter');
  const tab = () => page.textContent('#settingsTabs [aria-selected="true"]');
  await page.evaluate(() => ui.menus.showSettings('controls'));
  const hold = (down) =>
    page.evaluate((down) => {
      const buttons = Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: 0 }));
      navigator.getGamepads = () => [{ connected: true, axes: [0, 0, 0, 0], buttons }];
    }, down);
  const tabs = [];
  for (const button of [5, 5, 4, 4, 4]) {
    await hold([]);
    await wait(page, 60);
    await hold([button]);
    await wait(page, 60);
    tabs.push(await tab());
  }
  assert.deepEqual(tabs, ['Graphics', 'Sound', 'Graphics', 'Controls', 'Controls'], 'the first page is the end');
  await page.evaluate(() => (navigator.getGamepads = () => []));
  await page.evaluate(() => ui.scene('title'));
});

test('a mark on the chart of the logbook leads to its entry', { skip }, async () => {
  const { page } = desk;
  await page.evaluate(() => ui.scene('logbook'));
  const spots = page.locator('.chart .spot');
  assert.equal(await spots.count(), 17, 'every world and every phenomenon');
  await spots.last().click();
  assert.equal(await page.textContent('#logbookTabs [aria-selected="true"]'), 'Phenomena0 of 3');
  await spots.first().click();
  assert.match(await page.textContent('#logbookTabs [aria-selected="true"]'), /^Worlds/);
  assert.equal(await page.locator('#entries [aria-current]').count(), 1);
  await page.evaluate(() => ui.scene('title'));
});

test('one press makes you another animal, and one more leads back', { skip }, async () => {
  const { page } = desk;
  await page.evaluate(() => {
    ui.logbook.animals.orca = 9;
    ui.scene('pause');
    ui.menus.show('animals');
  });
  const now = () => page.evaluate(() => [ui.menus.open, ui.state.species, document.querySelector('#animalCard h3').textContent]);
  await page.hover('#animalList [data-id="narwhal"]');
  assert.deepEqual(await now(), ['animals', 'humpback', 'Not met yet']);
  await page.click('#animalList [data-id="narwhal"]', { force: true }); // it says that it cannot be chosen, but it can be pressed
  assert.deepEqual(await now(), ['animals', 'humpback', 'Not met yet'], 'it does not trust you yet');
  await page.click('#animalList [data-id="orca"]');
  assert.deepEqual(await now(), ['animals', 'orca', 'Orca']);
  await page.click('#animalList [data-id="orca"]');
  assert.equal(await page.evaluate(() => ui.menus.open), 'pause');
  assert.equal(await page.textContent('#pauseAnimal'), 'Orca');
  await page.evaluate(() => ui.menus.show('animals'));
  await page.click('#animalList [data-id="humpback"]'); // as the tests after this one expect it
  await page.evaluate(() => (delete ui.logbook.animals.orca, ui.scene('title')));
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
