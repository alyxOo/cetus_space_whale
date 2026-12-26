// The save file through the whole game: node test/game.mjs test/plays/save.mjs [width height] [touch=1] [look=1]
// It wakes worlds, pauses, catches the file, forgets everything, loads the file and wants the progress back. look=1 only takes pictures
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unpack } from '../../src/play/savefile.js';

export default async ({ page, options, game, run, shot, pastStory, log }) => {
  const width = page.viewportSize().width;
  const picture = async (name) => {
    await page.waitForTimeout(300);
    await shot(`${name}-${width}`);
  };
  const press = (target) => (options.touch ? target.tap() : target.click());
  const wait = (test, value) => page.waitForFunction(test, value, { timeout: 240000 });
  const box = page.locator('#settingsPage');
  const group = box.getByRole('radiogroup', { name: 'Save file' });
  const row = {
    automatic: group.getByRole('radio', { name: 'Automatic' }),
    off: group.getByRole('radio', { name: 'Off' }),
    load: box.getByRole('button', { name: 'Load a file' }),
    text: box.locator('textarea'),
  };
  /** the page about the save file, from the title or from a pause, and back again */
  const openRow = async (screen) => {
    await press(page.locator(`${screen} [data-show="settings"]`));
    await press(page.locator('#settingsTabs [data-tab="file"]'));
  };
  const goBack = () => press(page.locator('#settings [data-back]'));
  const isOn = async (radio) => (await radio.getAttribute('aria-checked')) === 'true';
  /** what has happened to the file stands in its row, and on the title and in the pause in a line of its own */
  const says = async (start, where = '#settingsPage .below p') => {
    await wait(([where, start]) => document.querySelector(where).textContent.startsWith(start), [where, start]);
    log('  it says:', await page.locator(where).textContent());
  };
  const wake = (id) => game((id) => window.game.parts.rules.wakeUp(window.game.parts.world.bodies.find((b) => b.id === id)), id);
  /** which worlds are awake in the state and which ones look it */
  const awake = () =>
    game(() => ({
      state: [...window.game.state.awake].sort(),
      bodies: window.game.parts.world.bodies.filter((b) => b.sleeps && b.awake).map((b) => b.id).sort(), // prettier-ignore
    }));
  const pause = async () => {
    if (options.touch) await page.locator('[data-tap="pause"]').tap();
    else await page.keyboard.press('p');
    await run(0.03); // one step, in which the game asks for keys and buttons
    assert.equal(await game(() => window.game.menus.open), 'pause');
  };
  const start = async (button) => {
    await game(() => window.game.hold(false));
    await press(button);
    await pastStory(() => press(page.locator('#openingSkip')));
    await game(() => window.game.hold(true));
  };
  const files = [];
  page.on('download', (download) => files.push(download));
  const settled = () => page.waitForTimeout(700);
  // drawing takes seconds here, so the game stands still while the menus are used
  page.setDefaultTimeout(120000);
  await game(() => window.game.hold(true));

  await openRow('#title');
  await picture('1-settings');
  await press(row.automatic);
  await says('When you pause');
  assert.ok(await isOn(row.automatic));
  assert.equal(files.length, 0, 'there is nothing to keep yet');
  await goBack();

  log('swim, and wake two worlds');
  await start(page.locator('#start'));
  await run(1);
  await game(() => (window.game.logbook.animals.orca = 3));
  await wake('diphda');
  await wake('tauCeti');
  await game(() => (window.game.parts.feeding.eaten = window.game.state.krill = 321));
  await run(25);
  await settled();
  assert.equal(files.length, 0, 'nothing in the middle of swimming');
  await pause();
  await settled();
  assert.equal(files.length, 1, 'the pause brings a file');
  assert.equal(files[0].suggestedFilename(), 'cetus-space-whale-save.json');
  await says('Saved to your downloads', '#pauseLine');
  await picture('2-pause');
  if (options.look) return;
  const path = await files[0].path();
  const text = fs.readFileSync(path, 'utf8');
  log(text);
  const { entries } = unpack(text);
  assert.deepEqual(entries['voyage-cetus'].awake, ['diphda', 'tauCeti']);
  assert.equal(entries['voyage-cetus'].krill, 321);
  assert.equal(entries.logbook.animals.orca, 3);

  log('the browser forgets everything');
  await game(() => localStorage.clear());
  await page.reload();
  await wait(() => window.game?.state.mode === 'title' && document.querySelector('canvas').classList.contains('on'));
  await game(() => window.game.hold(true));
  assert.equal(await page.textContent('#start'), 'Start swimming');
  assert.deepEqual(await awake(), { state: [], bodies: [] });

  log('and the file brings it back');
  await openRow('#title');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(row.load)]);
  await chooser.setFiles(path);
  await says('Loaded: 2 worlds awake, 1 friend');
  await picture('3-loaded');
  await goBack();
  assert.equal(await page.textContent('#start'), 'Keep swimming');
  assert.match(await page.textContent('#titleLine'), /^2 of \d+ worlds awake$/);
  await shot(`4-title-${width}`);
  await press(page.locator('#title [data-show="logbook"]'));
  assert.match(await page.locator('#logbookTabs small').first().textContent(), /^[2-9] of/);
  assert.equal(await page.locator('#entries .bright').count(), 2);
  await press(page.locator('#logbook [data-back]'));
  await start(page.locator('#start'));
  assert.deepEqual(await awake(), { state: ['diphda', 'tauCeti'], bodies: ['diphda', 'tauCeti'] });
  assert.equal(await game(() => window.game.parts.feeding.eaten), 321, 'the krill is counted on');
  await run(1);
  await shot(`5-swimming-again-${width}`);

  log('one file that is written again and again');
  await pause();
  await game(() => {
    window.written = [];
    window.showSaveFilePicker = async ({ suggestedName }) => ({
      kind: 'file',
      name: suggestedName,
      createWritable: async () => {
        let text = '';
        return { write: async (more) => void (text += more), close: async () => void window.written.push({ at: Date.now(), text }) };
      },
    });
  });
  const written = async () => (await game(() => window.written)).map(({ at, text }) => ({ at, ...unpack(text).entries['voyage-cetus'] }));
  await openRow('#pause');
  await press(row.automatic);
  await says('Your progress is always in cetus-space-whale-save.json');
  assert.equal((await written()).length, 1, 'at once');
  await goBack();
  await start(page.locator('#pause [data-do="resume"]'));
  await wake('mira');
  await wait(() => window.written.length > 1); // without a pause. A busy browser takes its time for it
  let all = await written();
  assert.deepEqual(all.at(-1).awake, ['diphda', 'tauCeti', 'mira'], 'a world that wakes is written at once');
  const count = all.length;
  await run(24); // the game saves on the way
  await settled();
  assert.equal((await written()).length, count, 'but swimming on is not');
  await wait((count) => window.written.length > count, count);
  all = await written();
  assert.ok(all.at(-1).at - all.at(-2).at >= 19900, `${all.at(-1).at - all.at(-2).at} ms between two writes`);
  assert.ok(all.at(-1).seconds > all.at(-2).seconds);
  assert.equal(files.length, 1, 'and no more downloads');

  log('nothing works');
  await pause();
  await openRow('#pause');
  await press(row.off);
  await game(() => {
    delete window.showSaveFilePicker;
    URL.createObjectURL = () => {
      throw new TypeError('not in this browser');
    };
  });
  await press(row.automatic);
  await says('When you pause'); // the last file has everything, so nothing is tried yet
  await goBack();
  await start(page.locator('#pause [data-do="resume"]'));
  await wake('batenKaitos');
  await pause();
  await says('Files cannot be saved here', '#pauseLine');
  await openRow('#pause');
  await says('Files cannot be saved here');
  assert.ok(await isOn(row.off));
  assert.deepEqual(unpack(await row.text.inputValue()).entries['voyage-cetus'].awake, ['diphda', 'tauCeti', 'mira', 'batenKaitos']);
  await picture('6-text');
  await goBack();
  await start(page.locator('#pause [data-do="resume"]'));

  log('a file from elsewhere, loaded in a pause');
  await pause();
  await openRow('#pause');
  const more = structuredClone(entries);
  more['voyage-cetus'].awake = ['menkar'];
  await row.text.fill(JSON.stringify({ format: 'cetus-space-whale-save', version: 1, date: new Date().toISOString(), entries: more }));
  await says('Loaded: 1 world awake, 1 friend');
  await goBack();
  await start(page.locator('#pause [data-do="resume"]'));
  const everyone = ['batenKaitos', 'diphda', 'menkar', 'mira', 'tauCeti'];
  assert.deepEqual(await awake(), { state: everyone, bodies: everyone });
  log('all is well');
};
