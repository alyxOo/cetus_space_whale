// What the display and the menus say has to be true: which world a song wakes, whose news it is, and what a button leads to.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

const FINISHED = { awake: ['diphda', 'mira'], visited: ['diphda', 'mira'], krill: 900, seconds: 4000, finished: true };
let browser;
let page;
const problems = [];

before(async () => {
  if (skip) return;
  await claimSlot();
  ({ browser, page } = await open(await createPage(), { size: [1200, 700], problems, saved: { 'voyage-cetus': FINISHED } }));
});
beforeEach(() => !skip && page.evaluate(() => ((ui.state.auto = false), (ui.prefs.invert = false), (ui.state.species = 'humpback'))));
after(async () => {
  await browser?.close();
  assert.deepEqual(problems, []);
});

/** what the rules hand over from now on, and what the display makes of it */
const show = async (view) => {
  await page.evaluate((view) => (ui.scene('steer'), Object.assign(ui.view, view)), view);
  await page.waitForTimeout(900); // a note stays for a moment
};
const isSeen = (id) => page.evaluate((id) => Number(getComputedStyle(document.getElementById(id)).opacity) > 0, id);

test('the note about a song that is long enough names the world that wakes, not what a finger points at', { skip }, async () => {
  const target = { name: 'Orca', distance: 100, x: 0, y: 0, behind: false, picked: true };
  await show({ song: 60, songNeeded: 40, sleeper: 'Mira', target, mouth: 'closed', singing: false, hearing: null });
  assert.equal(await page.textContent('#songNote'), 'Enough to wake Mira');
  await show({ song: 60, singing: true, hearing: { name: 'Mira', wake: 0.4 }, songNeeded: 24 });
  assert.equal(await page.textContent('#songNote'), 'Waking Mira, 40%');
  await show({ singing: true, song: 0 });
  assert.equal(await page.textContent('#songNote'), 'Singing', 'with nothing left it wakes no further');
});

test('names, news and lessons do not outlast the place where they belong', { skip }, async () => {
  await page.evaluate(() => {
    ui.scene('steer');
    ui.hud.arrive('Mira', 'A star');
    for (const line of ['One', 'Two', 'Three']) ui.hud.say(line, 30);
  });
  await page.waitForTimeout(300);
  assert.deepEqual([await isSeen('arrival'), await isSeen('news')], [true, true]);
  await page.evaluate(() => ui.hud.show(false)); // back to the title
  await page.evaluate(() => (ui.hud.say('Tau Ceti is marked', 30), ui.hud.show(true)));
  await page.waitForTimeout(2600);
  assert.equal(await isSeen('arrival'), false);
  assert.equal(await page.textContent('#news'), 'Tau Ceti is marked', 'what was said on the title is still to come');
});

test('a sign tells how long it still takes, and right after a jump nothing of the way before', { skip }, async () => {
  const [before, after] = await page.evaluate(() => {
    ui.scene('steer');
    let distance = 90000;
    /** what stands on the sign when you have come so much closer each second */
    const swim = (seconds, speed) => {
      for (let t = 0; t < seconds; t += 1 / 30) {
        distance -= speed / 30;
        ui.hud.update(1 / 30, { ...ui.view, target: { name: 'Mira', distance, x: 0, y: 0.3, behind: false } });
      }
      return document.querySelector('#target span').textContent;
    };
    return [swim(8, 1500), ((distance = 20000), swim(0.1, 0))];
  });
  assert.equal(before, '47,000 fathoms, about 52 s');
  assert.equal(after, '12,000 fathoms');
});

test('a marker does not stand under the big name of a place, and comes back after it', { skip }, async () => {
  const at = (x, y) => ({ name: 'Orca', distance: 100, x, y, behind: false });
  const places = { 'in the picture': [at(0, 0.3), false], 'above it': [at(0, 3), false], 'to the side': [at(3, 0), true] };
  for (const [where, [target, staysThere]] of Object.entries(places)) {
    await show({ target });
    await page.evaluate(() => ui.hud.arrive('Mira', 'A star'));
    await page.waitForTimeout(600);
    assert.equal(await isSeen('target'), staysThere, where);
    await page.evaluate(() => ui.hud.forget());
    await page.waitForTimeout(600);
    assert.equal(await isSeen('target'), true, `${where}, afterwards`);
  }
});

test('the plate behind a lesson or a line of news is as narrow as its words', { skip }, async () => {
  await page.setViewportSize({ width: 960, height: 540 });
  await page.evaluate(() => (ui.hud.forget(), ui.scene('steer'), ui.hud.forget()));
  await page.evaluate(() => {
    ui.hud.teach('ram');
    ui.hud.say('The fastest winds in the solar system blow on Neptune, up to about 2,000 kilometres an hour.', 20);
  });
  await page.waitForTimeout(900);
  for (const id of ['lesson', 'news']) {
    const [plate, words, lines] = await page.evaluate((id) => {
      const element = document.getElementById(id);
      const range = document.createRange();
      range.selectNodeContents(element);
      const box = range.getBoundingClientRect();
      return [element.getBoundingClientRect().width, box.width, box.height / parseFloat(getComputedStyle(element).lineHeight || '24')];
    }, id);
    assert.ok(lines > 1.5, `${id} should take two lines: ${lines}`);
    assert.ok(plate - words < 46, `${id}: ${words.toFixed(0)} pixels of words on a plate of ${plate.toFixed(0)}`);
  }
  await page.evaluate(() => ui.hud.forget());
  await page.setViewportSize({ width: 1200, height: 700 });
});

test('the lesson about steering knows whether up and down are flipped', { skip }, async () => {
  await page.evaluate(() => (ui.hud.forget(), ui.scene('steer')));
  await page.waitForTimeout(300);
  assert.match(await page.textContent('#lesson'), /^W dives, S climbs/);
  await page.evaluate(() => (ui.prefs.invert = true));
  await page.waitForTimeout(100);
  assert.match(await page.textContent('#lesson'), /^W climbs, S dives/);
});

test('the name under the mouse is hidden together with the mouse', { skip }, async () => {
  await show({ target: null });
  await page.mouse.move(400, 300);
  await page.mouse.move(420, 300);
  await page.evaluate(() => ui.hud.hover({ name: 'Mira', x: 0.4, y: 0.4 }));
  await page.waitForTimeout(400);
  assert.equal(await isSeen('hover'), true);
  await page.waitForTimeout(3600);
  assert.deepEqual(
    [await isSeen('hover'), await page.evaluate(() => getComputedStyle(document.getElementById('view')).cursor)],
    [false, 'none'],
  );
});

test('a voyage goes on after its finale, and the title says so', { skip }, async () => {
  await page.evaluate(() => ui.scene('title'));
  assert.equal(await page.textContent('#start'), 'Keep swimming');
  assert.equal(await page.textContent('#titleLine'), '2 of 14 worlds awake');
});

test('a game that is installed and fills the screen anyway has no switch for it that says Off', { skip }, async () => {
  const count = () => page.evaluate(() => (ui.scene('graphics'), document.querySelectorAll('#settings [data-id="fullscreen"]').length));
  assert.equal(await count(), 1);
  await page.evaluate(() => ((window.askMedia = matchMedia), (window.matchMedia = () => ({ matches: true }))));
  assert.equal(await count(), 0);
  await page.evaluate(() => (window.matchMedia = window.askMedia));
});

test('"Swim there" on the title leads into the voyage that the logbook tells about', { skip }, async () => {
  await page.evaluate(() => ((ui.state.mode = 'title'), ui.scene('voyages'), document.querySelectorAll('.voyage .plate')[1].click()));
  assert.equal(await page.textContent('#pickVoyage b'), 'Solar system');
  await page.click('[data-show="logbook"]');
  await page.click('#entries button');
  await page.evaluate(() => (ui.events.length = 0));
  await page.click('#entry .plate');
  assert.equal(await page.textContent('#pickVoyage b'), 'Cetus');
  await page.click('#start');
  const [[, id], [name, wish]] = await page.evaluate(() => ui.events.filter(([name]) => name !== 'listen'));
  assert.deepEqual([id, name, wish.voyage], ['diphda', 'start', 'cetus']);
});

test('the mouse can be seen beside a menu, however long nobody had touched it', { skip }, async () => {
  const cursor = () => page.evaluate(() => getComputedStyle(document.getElementById('view')).cursor);
  await page.evaluate(() => {
    ui.scene('steer');
    ui.hud.hover({ name: 'Mira', x: 0.4, y: 0.4 });
    ui.hud.update(9, ui.view); // for so long
  });
  assert.equal(await cursor(), 'none');
  await page.evaluate(() => ui.scene('pause'));
  assert.equal(await cursor(), 'auto', 'and there is nothing to click on in the picture');
});

test('nobody can press a button of the display while it is away, as before the page of the finale', { skip }, async () => {
  const pressed = () =>
    page.evaluate(() => {
      const { left, top, width, height } = document.getElementById('soundButton').getBoundingClientRect();
      return document.elementFromPoint(left + width / 2, top + height / 2).closest('button')?.id;
    });
  await page.evaluate(() => (ui.scene('steer'), ui.hud.show(true)));
  assert.equal(await pressed(), 'soundButton');
  await page.evaluate(() => ui.hud.show(false));
  assert.equal(await pressed(), undefined);
  await page.evaluate(() => ui.scene('steer'));
  assert.equal(await pressed(), 'soundButton', 'and it comes back');
});

test('with calm motion nothing moves, neither a switch nor the song', { skip }, async () => {
  /** does the song look different a moment later, when it is full already? */
  const sways = () =>
    page.evaluate(() => {
      const song = document.getElementById('wave');
      const swim = (steps) => Array.from({ length: steps }, () => ui.hud.update(0.05, ui.view));
      swim(80);
      const before = song.toDataURL();
      swim(5);
      return song.toDataURL() !== before;
    });
  await page.evaluate(() => ((ui.prefs.calm = true), ui.menus.refresh(), ui.scene('graphics')));
  const seconds = await page.evaluate(() => getComputedStyle(document.querySelector('.switch'), '::after').transitionDuration);
  assert.ok(parseFloat(seconds) < 0.02, seconds);
  await show({ singing: true, song: 60, mouth: 'open', hearing: { name: 'Mira', wake: 0.4 } });
  assert.equal(await sways(), false);
  await page.evaluate(() => ((ui.prefs.calm = false), ui.menus.refresh()));
  assert.equal(await sways(), true, 'without it the bars follow your voice');
});

test('with forced colours one still sees the panel, where the focus is and what is chosen', { skip }, async () => {
  await page.emulateMedia({ forcedColors: 'active' });
  const styleOf = (selector, what) => page.evaluate(([selector, what]) => getComputedStyle(document.querySelector(selector))[what], [selector, what]); // prettier-ignore
  for (const scene of ['pause', 'question', 'animals']) {
    await page.evaluate((scene) => ui.scene(scene), scene);
    assert.notEqual(await styleOf(':focus', 'outlineStyle'), 'none', scene);
  }
  assert.notEqual(await styleOf('#panel', 'backgroundColor'), 'rgba(0, 0, 0, 0)');
  await page.evaluate(() => ui.scene('graphics'));
  for (const chosen of ['.tabs [aria-selected="true"]', '.choices [aria-checked="true"] span'])
    assert.match(await styleOf(chosen, 'textDecorationLine'), /underline/, chosen);
  await page.emulateMedia({ forcedColors: 'none' });
});
