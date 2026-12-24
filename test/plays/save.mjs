// The save file through the whole game: node test/game.mjs test/plays/save.mjs [width height] [touch=1] [look=1]
// It wakes worlds, pauses, catches the file, forgets everything, loads the file and wants the progress back. look=1 only takes pictures
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unpack } from '../../src/play/savefile.js';

export default async ({ page, options, game, run, shot, log }) => {
  const width = page.viewportSize().width;
  const picture = async (name, screen) => {
    await page.locator(`${screen} .below`).evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await shot(`${name}-${width}`);
  };
  const press = (target) => (options.touch ? target.tap() : target.click());
  const wait = (test, value) => page.waitForFunction(test, value, { timeout: 240000 });
  const row = (screen) => {
    const group = page.locator(screen).getByRole('radiogroup', { name: 'Save file' });
    return {
      automatic: group.getByRole('radio', { name: 'Automatic' }),
      off: group.getByRole('radio', { name: 'Off' }),
      now: page.locator(screen).getByRole('button', { name: 'Download now' }),
      load: page.locator(screen).getByRole('button', { name: 'Load a file' }),
      note: page.locator(screen + ' .below p'),
      text: page.locator(screen + ' textarea'),
    };
  };
  const isOn = async (radio) => (await radio.getAttribute('aria-checked')) === 'true';
  const says = async (screen, start) => {
    await wait(([s, start]) => document.querySelector(s + ' .below p').textContent.startsWith(start), [screen, start]);
    log('  the row says:', await row(screen).note.textContent());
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
    await wait(() => window.game.state.mode === 'play');
    await game(() => window.game.hold(true));
  };
  const files = [];
  page.on('download', (download) => files.push(download));
  const settled = () => page.waitForTimeout(700);
  // drawing takes seconds here, so the game stands still while the menus are used
  page.setDefaultTimeout(120000);
  await game(() => window.game.hold(true));

  await press(page.locator('#title [data-show="settings"]'));
  await picture('1-settings', '#settings');
  await press(row('#settings').automatic);
  await says('#settings', 'When you pause');
  assert.ok(await isOn(row('#settings').automatic));
  assert.equal(files.length, 0, 'there is nothing to keep yet');
  await press(page.locator('#settings [data-back]'));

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
  await says('#pause', 'Saved to your downloads');
  await picture('2-pause', '#pause');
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
  await press(page.locator('#title [data-show="settings"]'));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), press(row('#settings').load)]);
  await chooser.setFiles(path);
  await says('#settings', 'Loaded: 2 worlds awake, 1 friend');
  await picture('3-loaded', '#settings');
  await press(page.locator('#settings [data-back]'));
  assert.equal(await page.textContent('#start'), 'Keep swimming');
  assert.match(await page.textContent('#titleLine'), /^2 of \d+ worlds awake$/);
  await shot(`4-title-${width}`);
  await press(page.locator('#title [data-show="logbook"]'));
  assert.match(await page.locator('#logbookTabs span').first().textContent(), /^[2-9] of/);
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
  await press(row('#pause').automatic);
  await says('#pause', 'Your progress is always in cetus-space-whale-save.json');
  assert.equal((await written()).length, 1, 'at once');
  await start(page.locator('#pause [data-do="resume"]'));
  await wake('mira');
  await settled();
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
  await press(row('#pause').off);
  await game(() => {
    delete window.showSaveFilePicker;
    URL.createObjectURL = () => {
      throw new TypeError('not in this browser');
    };
  });
  await press(row('#pause').automatic);
  await says('#pause', 'When you pause'); // the last file has everything, so nothing is tried yet
  await start(page.locator('#pause [data-do="resume"]'));
  await wake('batenKaitos');
  await pause();
  await says('#pause', 'Files cannot be saved here');
  assert.ok(await isOn(row('#pause').off));
  assert.deepEqual(unpack(await row('#pause').text.inputValue()).entries['voyage-cetus'].awake, [
    'diphda',
    'tauCeti',
    'mira',
    'batenKaitos',
  ]);
  await picture('6-text', '#pause');
  await start(page.locator('#pause [data-do="resume"]'));

  log('a file from elsewhere, loaded in a pause');
  await pause();
  const more = structuredClone(entries);
  more['voyage-cetus'].awake = ['menkar'];
  await row('#pause').text.fill(
    JSON.stringify({ format: 'cetus-space-whale-save', version: 1, date: new Date().toISOString(), entries: more }),
  );
  await says('#pause', 'Loaded: 1 world awake, 1 friend');
  await start(page.locator('#pause [data-do="resume"]'));
  const everyone = ['batenKaitos', 'diphda', 'menkar', 'mira', 'tauCeti'];
  assert.deepEqual(await awake(), { state: everyone, bodies: everyone });
  log('all is well');
};
