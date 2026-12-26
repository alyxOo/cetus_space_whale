// The save file in the settings with real clicks, keys, files and downloads: node --test test/ui/save.test.mjs
// Runs on the page without the game (lab/ui.js). The way through the whole game is test/plays/save.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, afterEach, before, test } from 'node:test';
import { pack, unpack } from '../../src/play/savefile.js';
import { BROWSER, isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

const NAME = 'cetus-space-whale-save.json';
/** a player with three worlds, one friend and the orca as last animal */
const PROGRESS = {
  logbook: {
    worlds: { diphda: { name: 'Diphda', voyage: 'cetus' }, mira: { name: 'Mira', voyage: 'cetus' } },
    animals: { orca: 3, dolphin: 1 },
    phenomena: { comet: true },
  },
  last: { voyage: 'cetus', seed: 1, species: 'orca' },
  lessons: ['steer'],
  'voyage-cetus': { awake: ['diphda', 'mira', 'menkar'], visited: ['diphda', 'mira', 'menkar'], krill: 500, seconds: 700, finished: false },
};
const FILE = { name: NAME, mimeType: 'application/json', buffer: Buffer.from(pack(PROGRESS)) };
let html;
let browser;
const problems = [];

before(async () => {
  if (skip) return;
  await claimSlot();
  html = await createPage();
});
afterEach(async () => {
  await browser?.close();
  browser = null;
  assert.deepEqual(problems.splice(0), []);
});
after(() => browser?.close());

/** saved: what the browser holds before the page opens */
async function visit({ size = [1200, 700], ...options } = {}) {
  const lab = await open(html, { size, problems, ...options });
  browser = lab.browser;
  lab.page.on('filechooser', () => {}); // playwright only catches these dialogs once somebody listens, and a key is faster than that
  return lab.page;
}
/** what stands on the page about the save file. The scene "file" opens it on the title, "kept" in a pause */
const row = (page) => {
  const box = page.locator('#settingsPage');
  const group = box.getByRole('radiogroup', { name: 'Save file' });
  return {
    automatic: group.getByRole('radio', { name: 'Automatic' }),
    off: group.getByRole('radio', { name: 'Off' }),
    now: box.getByRole('button', { name: 'Download now' }),
    load: box.getByRole('button', { name: 'Load a file' }),
    note: box.locator('.below p'),
    text: box.locator('textarea'),
    copy: box.getByRole('button', { name: 'Copy the text' }),
  };
};
const scene = (page, name) => page.evaluate((name) => ui.scene(name), name);
const isOn = async (radio) => (await radio.getAttribute('aria-checked')) === 'true';
const read = async (download) => fs.readFileSync(await download.path(), 'utf8');
/** lets go of files over the page. Says whether the page kept the browser from opening them itself */
const drop = (page, text, name = NAME) =>
  page.evaluate(
    ([text, name]) => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File([text], name));
      const event = new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true });
      document.elementFromPoint(300, 300).dispatchEvent(event);
      return event.defaultPrevented;
    },
    [text, name],
  );

test('the button downloads everything that the browser holds', { skip }, async () => {
  const page = await visit({ saved: PROGRESS });
  await scene(page, 'file');
  const [download] = await Promise.all([page.waitForEvent('download'), row(page).now.click()]);
  assert.equal(download.suggestedFilename(), NAME);
  assert.deepEqual(unpack(await read(download)).entries, PROGRESS);
  assert.equal(await row(page).note.textContent(), 'Saved to your downloads.');
});

test('switched on in a pause it downloads at once, and the next pause brings no second file', { skip }, async () => {
  const page = await visit({ saved: PROGRESS });
  const files = [];
  page.on('download', (download) => files.push(download));
  await scene(page, 'kept');
  assert.ok(await isOn(row(page).off));
  await row(page).automatic.click();
  await page.waitForTimeout(500);
  assert.ok(await isOn(row(page).automatic));
  assert.equal(files.length, 1);
  assert.deepEqual(unpack(await read(files[0])).entries, PROGRESS);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await scene(page, 'kept');
  await page.waitForTimeout(500);
  assert.equal(files.length, 1);
  await row(page).off.click();
  assert.ok(await isOn(row(page).off));
});

test('something new is downloaded by the next pause, the way back to the title or the finale', { skip }, async () => {
  for (const [name, first] of [
    ['pause', 'full'],
    ['finale', 'full'],
    ['title', 'pause'],
  ]) {
    const page = await visit({ saved: { ...PROGRESS, prefs: { saveFile: true }, download: { at: 0, owed: true } } });
    const files = [];
    page.on('download', (download) => files.push(download));
    await scene(page, 'loading');
    await scene(page, 'title');
    await page.waitForTimeout(300);
    assert.equal(files.length, 0, 'opening the page is no reason for a file');
    if (first === 'pause') await page.evaluate(() => localStorage.setItem('cetus2-download', '{"at":0,"owed":false}'));
    await scene(page, first);
    if (first === 'pause') await page.evaluate(() => localStorage.setItem('cetus2-download', '{"at":0,"owed":true}'));
    await page.waitForTimeout(300);
    assert.equal(files.length, 0, 'not while swimming');
    await scene(page, name);
    await page.waitForTimeout(500);
    assert.equal(files.length, 1, name);
    await browser.close();
  }
});

test('a chosen file is on the title and in the logbook at once', { skip }, async () => {
  const page = await visit();
  await scene(page, 'title');
  assert.equal(await page.textContent('#start'), 'Start swimming');
  await scene(page, 'file');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), row(page).load.click()]);
  await chooser.setFiles(FILE);
  await page.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent.startsWith('Loaded'));
  assert.equal(await row(page).note.textContent(), 'Loaded: 3 worlds awake, 1 friend');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => ui.menus.open), 'title');
  assert.equal(await page.textContent('#start'), 'Keep swimming');
  assert.equal(await page.textContent('#titleLine'), '3 of 14 worlds awake');
  assert.equal(await page.textContent('#pickAnimal b'), 'Orca');
  await page.click('[data-show="logbook"]');
  assert.deepEqual(await page.locator('#logbookTabs small').allTextContents(), ['4 of 9', '3 of 14', '3 of 9', '1 of 4']);
  assert.equal(await page.locator('#entries .bright').count(), 3);
  // the same file once more, the chooser must not be tired of it
  await scene(page, 'file');
  const [again] = await Promise.all([page.waitForEvent('filechooser'), row(page).load.click()]);
  await again.setFiles({ ...FILE, buffer: Buffer.from('A letter to my grandmother') });
  await page.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent.startsWith('This is not'));
});

test('a file can be dropped on the title, and a wrong one changes nothing', { skip }, async () => {
  const page = await visit();
  await scene(page, 'title');
  assert.equal(await drop(page, '{"a":"<img src=x onerror=alert(1)>"}', 'shopping.json'), true);
  await page.waitForFunction(() => document.getElementById('titleLine').textContent.startsWith('This is not a save'));
  assert.equal(await page.textContent('#start'), 'Start swimming');
  await page.setViewportSize({ width: 1000, height: 480 }); // where the line is hidden as long as it has no news
  assert.ok(await page.isVisible('#titleLine'));
  await scene(page, 'title');
  assert.ok(!(await page.isVisible('#titleLine')));
  await drop(page, pack(PROGRESS));
  await page.waitForFunction(() => document.getElementById('titleLine').textContent === 'Loaded: 3 worlds awake, 1 friend');
  assert.ok(await page.isVisible('#titleLine'));
  assert.equal(await page.textContent('#live'), 'Loaded: 3 worlds awake, 1 friend', 'a screen reader hears it');
  assert.equal(await page.textContent('#start'), 'Keep swimming');
  assert.deepEqual(await page.evaluate(() => ui.events.filter(([name]) => name === 'swimAs')), [['swimAs', 'orca']]);
  await scene(page, 'file');
  await page.keyboard.press('Escape');
  assert.equal(await page.textContent('#titleLine'), '3 of 14 worlds awake', 'the news is gone when the title comes back');
  // while you swim a file does nothing, but the browser must not leave the game to show it either
  await scene(page, 'full');
  assert.equal(await drop(page, pack({ ...PROGRESS, 'voyage-solar': PROGRESS['voyage-cetus'] })), true);
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => localStorage.getItem('cetus2-voyage-solar')), null);
});

test('what was learned on another device is not taught again', { skip }, async () => {
  const page = await visit();
  const lesson = async () => {
    await scene(page, 'steer');
    await page.waitForTimeout(700);
    return page.evaluate(() => !document.getElementById('lesson').classList.contains('away'));
  };
  assert.equal(await lesson(), true);
  await page.evaluate(() => ui.hud.show(false));
  await scene(page, 'title');
  await drop(page, pack(PROGRESS));
  await page.waitForFunction(() => document.getElementById('start').textContent === 'Keep swimming');
  assert.equal(await lesson(), false);
});

test('what was done in another tab is here at once, so that an old tab does not write over it', { skip }, async () => {
  const page = await visit();
  await page.evaluate(() => ((ui.state.mode = 'title'), ui.scene('title')));
  assert.equal(await page.textContent('#start'), 'Start swimming');
  const other = await page.context().newPage();
  await other.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: '<p>the same game</p>' }));
  await other.goto('http://lab.test/other');
  await other.evaluate(
    (progress) => Object.entries(progress).forEach(([key, value]) => localStorage.setItem('cetus2-' + key, JSON.stringify(value))),
    PROGRESS,
  );
  await page.waitForFunction(() => document.getElementById('titleLine').textContent === '3 of 14 worlds awake');
  assert.equal(await page.textContent('#pickAnimal b'), 'Orca');
  assert.deepEqual(await page.evaluate(() => [...ui.state.awake].sort()), ['diphda', 'menkar', 'mira']);
  await scene(page, 'steer');
  await page.waitForTimeout(700);
  assert.ok(
    await page.evaluate(() => document.getElementById('lesson').classList.contains('away')),
    'what was learned there is known here',
  );
});

test('the game hears of a loaded save at once, and then everything goes on as usual', { skip }, async () => {
  const page = await visit();
  const events = () => page.evaluate(() => ui.events.splice(0).map(([name]) => name));
  await scene(page, 'title');
  await events();
  await drop(page, pack(PROGRESS));
  await page.waitForFunction(() => document.getElementById('start').textContent === 'Keep swimming');
  assert.deepEqual(await events(), ['swimAs', 'restored'], 'the animal behind the title changes, then the worlds wake');
  await page.click('#start');
  assert.deepEqual(await events(), ['start']);
  await scene(page, 'pause');
  await drop(page, pack({ ...PROGRESS, last: { voyage: 'solar', seed: 1, species: 'humpback' } }));
  await page.waitForFunction(() => document.getElementById('pauseLine').textContent.startsWith('Loaded'));
  assert.deepEqual(await events(), ['restored'], 'in a pause you stay who you are');
  await page.locator('#pause [data-do="resume"]').click();
  assert.deepEqual(await events(), ['resume']);
});

test('inside an artifact the row lights up when the host is there, and asks right in the click', { skip }, async () => {
  const page = await visit({ saved: { ...PROGRESS, prefs: { saveFile: true } } }); // switched on at the last visit
  await page.addInitScript(() => {
    if (self === top) return;
    window.saves = [];
    const save = ({ filename, data }) =>
      new Promise((done, fail) => window.saves.push({ filename, data, during: window.event?.type, done, fail }));
    window.claude = {
      use: (name) => new Promise((go) => (window.arrive = () => go(name === 'downloads' ? Object.freeze({ save }) : null))),
    };
  });
  // the page around it has another origin, as in Claude
  await page.route('http://claude.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><iframe src="http://lab.test/" style="width:1100px;height:650px"></iframe>',
    }),
  );
  await page.goto('http://claude.test/');
  const frame = page.frames().at(-1);
  await frame.waitForFunction(() => window.ui);
  const files = [];
  page.on('download', (download) => files.push(download));
  const saves = () => frame.evaluate(() => window.saves.map(({ filename, data, during }) => ({ filename, data, during })));
  const { automatic, off, now, load, note, text } = row(frame);

  await scene(frame, 'file');
  assert.equal(await note.textContent(), 'Files cannot be saved here. Copy this text to keep it, or paste one to load it.');
  assert.deepEqual([await text.count(), await now.count(), await load.count()], [1, 0, 1]);
  assert.ok(await isOn(off), 'it does not work yet');
  await frame.evaluate(() => window.arrive());
  await now.waitFor();
  assert.equal(await text.count(), 0);
  assert.ok(await isOn(automatic), 'the wish from the last visit is back');
  assert.match(await note.textContent(), /^When you pause/);
  assert.equal((await saves()).length, 0, 'but nobody is asked out of the blue');

  await off.click();
  assert.match(await note.textContent(), /^Your progress stays/);
  await automatic.click();
  const [first] = await saves();
  assert.deepEqual([first.filename, first.during], [NAME, 'click']);
  assert.deepEqual(unpack(first.data).entries, PROGRESS);
  await frame.evaluate(() => window.saves[0].done({ status: 'saved' }));
  await frame.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent === 'Saved to your downloads.');
  assert.ok(await isOn(automatic));

  // something new, and then back to the title
  await scene(frame, 'pause');
  await frame.evaluate(() => localStorage.setItem('cetus2-download', '{"at":0,"owed":true}'));
  await frame.locator('#pause [data-do="leave"]').click();
  assert.equal((await saves())[1].during, 'click');
  await frame.evaluate(() => window.saves[1].fail({ code: 'declined' }));
  await frame.waitForFunction(() => document.getElementById('titleLine').textContent === 'No file was saved, so the save file is off now.');
  assert.equal(await frame.evaluate(() => localStorage.getItem('cetus2-download')), '{"at":0,"owed":true}');

  await scene(frame, 'file');
  assert.ok(await isOn(off));
  await now.click();
  assert.equal((await saves())[2].during, 'click');
  await frame.evaluate(() => window.saves[2].fail({ code: 'declined' }));
  await frame.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent === 'No file was saved.');
  await now.click();
  await frame.evaluate(() => window.saves[3].fail({ code: 'unavailable' }));
  await text.waitFor();
  assert.deepEqual([(await saves()).length, await now.count(), files.length], [4, 0, 0]);
});

test('keys alone reach everything in the row', { skip }, async () => {
  for (const size of [
    [390, 844],
    [1280, 720],
  ]) {
    const page = await visit({ size, saved: PROGRESS });
    await scene(page, 'file');
    const focused = () => page.evaluate(() => document.activeElement.textContent);
    const isInRow = () => page.evaluate(() => document.activeElement.dataset.id?.startsWith('save'));
    for (let i = 0; i < 12 && !(await isInRow()); i++) await page.keyboard.press('ArrowDown');
    assert.ok(await isInRow());
    await row(page).automatic.focus();
    const way = [];
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      await page.keyboard.press(key);
      way.push(await focused());
    }
    assert.deepEqual(way, ['Off', 'Load a file', 'Download now', 'Automatic'], size.join(' '));
    const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
    await download.path();
    assert.ok(await isOn(row(page).automatic));
    assert.equal(await focused(), 'Automatic', 'the focus stays where it was');
    await browser.close();
  }
});

test('in a frame that forbids everything the save goes out and in as text', { skip }, async () => {
  const page = await visit();
  await page.route('http://lab.test/frame', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><iframe sandbox="allow-scripts" src="/" style="width:1100px;height:650px"></iframe>',
    }),
  );
  await page.goto('http://lab.test/frame');
  const frame = page.frames().at(-1);
  await frame.waitForFunction(() => window.ui);
  assert.equal(await frame.evaluate(() => origin), 'null');
  await scene(frame, 'file');
  const { automatic, off, note, text, copy } = row(frame);
  await automatic.click();
  assert.ok(await isOn(off));
  assert.equal(await note.textContent(), 'Files cannot be saved here. Copy this text to keep it, or paste one to load it.');
  await text.fill('A letter to my grandmother');
  await frame.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent.startsWith('This is not a save'));
  await text.fill(pack(PROGRESS));
  await frame.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent === 'Loaded: 3 worlds awake, 1 friend');
  assert.deepEqual(unpack(await text.inputValue()).entries, PROGRESS, 'and now it shows the new state');
  await copy.click();
  await frame.waitForFunction(() => /Copied|marked/.test(document.querySelector('#settingsPage .below p').textContent));
  await page.keyboard.press('Escape');
  assert.equal(await frame.textContent('#start'), 'Keep swimming');
});

const isReadOnly = skip || (BROWSER === 'webkit' && 'WebKit cannot write to the file that stands in for the one on the disk');
/** A browser with the dialog for one file. The file is real, only that it lives in the private folder of the page, because nobody can press the buttons of a system dialog here */
async function visitWithDialog() {
  const page = await visit();
  await page.addInitScript(() => {
    if (!isSecureContext) return;
    window.asked = [];
    window.showSaveFilePicker = async ({ suggestedName }) => {
      window.asked.push('place');
      return (await navigator.storage.getDirectory()).getFileHandle(suggestedName, { create: true });
    };
    const isNew = !sessionStorage.getItem('visited'); // the browser forgets a permission between two visits
    sessionStorage.setItem('visited', 'yes');
    let granted = isNew;
    FileSystemHandle.prototype.queryPermission = async () => (granted ? 'granted' : 'prompt');
    FileSystemHandle.prototype.requestPermission = async () => {
      window.asked.push(navigator.userActivation.isActive ? 'click' : 'no click');
      granted = true;
      return 'granted';
    };
  });
  await page.goto('https://lab.test/');
  await page.waitForFunction(() => window.ui);
  const file = () =>
    page.evaluate(async (name) => (await (await (await navigator.storage.getDirectory()).getFileHandle(name)).getFile()).text(), NAME);
  return { page, file };
}

test('a browser that holds nothing asks for an old file first, because the dialog could replace it', { skip: isReadOnly }, async () => {
  const { page } = await visitWithDialog();
  const asked = () => page.evaluate(() => window.asked.length);
  await scene(page, 'title');
  await scene(page, 'file');
  await row(page).automatic.click();
  assert.equal(await page.evaluate(() => ui.menus.open), 'question');
  assert.equal(await page.textContent('#questionText'), 'Do you have a save file from before? Load it first. A new one could replace it.');
  assert.deepEqual(await page.locator('#question button').allTextContents(), ['Load a file', 'No, make a new one']);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => ui.menus.open), 'settings', 'Escape only closes the question');
  assert.equal(await asked(), 0);
  assert.ok(await isOn(row(page).off));
  await row(page).automatic.click();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
  await chooser.setFiles(FILE);
  await page.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent.startsWith('Loaded'));
  assert.equal(await asked(), 0);
  await row(page).automatic.click();
  await page.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent.includes('always in'));
  assert.equal(await asked(), 1, 'with progress of its own there is no question');
  // the other questions still have their own words
  await scene(page, 'question');
  assert.deepEqual(await page.locator('#question button').allTextContents(), ['No, keep it', 'Yes, start over']);
});

test('what has happened to a file can be seen wherever it was dropped, also on a phone that lies on its side', { skip }, async () => {
  const { page } = await visitWithDialog();
  await page.setViewportSize({ width: 844, height: 390 });
  const isInSight = async (selector) => {
    const { y, height } = await page.locator(selector).boundingBox();
    return y >= 0 && y + height < 390;
  };
  for (const [name, selector] of [
    ['title', '#titleLine'],
    ['pause', '#pauseLine'],
    ['graphics', '#settingsPage .below p'], // the page about the save file comes to the front
  ]) {
    await scene(page, name);
    await drop(page, 'A letter to my grandmother', 'letter.txt');
    await page.waitForFunction((selector) => document.querySelector(selector)?.textContent.startsWith('This is not'), selector);
    assert.ok(await isInSight(selector), name);
  }
  for (const button of ['No, make a new one', 'Load a file']) {
    await scene(page, 'kept');
    await row(page).off.click();
    await row(page).automatic.click();
    await page.locator('#question').getByRole('button', { name: button }).click();
    await page.waitForTimeout(400);
    assert.ok(await isInSight('#settingsPage .below p'), button);
  }
});

test('one file is chosen once, survives a reload, and the browser is only asked by a click on start', { skip: isReadOnly }, async () => {
  const { page, file } = await visitWithDialog();
  await scene(page, 'title');
  await scene(page, 'file');
  await row(page).automatic.click();
  await page.getByRole('button', { name: 'No, make a new one' }).click();
  await page.waitForFunction(() => document.querySelector('#settingsPage .below p').textContent.includes('always in'));
  assert.ok(await isOn(row(page).automatic));
  assert.deepEqual(unpack(await file()).entries, {});
  // main.js keeps the settings, the lab does not
  await page.evaluate(() => localStorage.setItem('cetus2-prefs', '{"saveFile":true}'));
  await page.evaluate(
    (progress) => Object.entries(progress).forEach(([key, value]) => localStorage.setItem('cetus2-' + key, JSON.stringify(value))),
    PROGRESS,
  );

  await page.goto('https://lab.test/');
  await page.waitForFunction(() => window.ui);
  await scene(page, 'loading');
  await scene(page, 'title');
  await page.waitForTimeout(600);
  assert.deepEqual(await page.evaluate(() => window.asked), [], 'never without a click');
  await scene(page, 'file');
  assert.equal(await row(page).note.textContent(), 'Your browser asks for the file again when you start swimming.');
  await page.keyboard.press('Escape');
  await page.click('#start');
  await page.waitForFunction(() => window.asked.length);
  assert.deepEqual(await page.evaluate(() => window.asked), ['click']);
  assert.equal(await page.evaluate(() => ui.menus.open), null, 'the game has started');
  await page.waitForTimeout(500);
  assert.deepEqual(unpack(await file()).entries, PROGRESS);
});
