// What the display and the menus say has to be true: which world a song wakes, whose news it is, and what a button leads to.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

const skip = !fs.existsSync('/usr/bin/google-chrome') && 'needs Chrome';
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
  assert.equal(await page.textContent('#songNote'), 'Waking Mira, 40 %');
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
  const count = () => page.evaluate(() => (ui.scene('settings'), document.querySelectorAll('#settings [data-id^="fullscreen"]').length));
  assert.equal(await count(), 2);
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
