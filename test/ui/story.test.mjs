// The pages of the story before a voyage: a button turns them, every key and pad works too, nothing is cut off, and it is told again in the logbook.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { texts } from '../../src/data/texts.js';
import { createPage, open } from './page.mjs';

const { story } = texts;
const problems = [];
let browser, page;

before(async () => {
  if (skip) return;
  await claimSlot();
  ({ browser, page } = await open(await createPage(), { size: [960, 540], problems }));
});
after(async () => {
  await browser?.close();
  assert.deepEqual(problems, []);
});
const tell = (text, isLast) => page.evaluate(([text, isLast]) => ui.menus.tell(text, isLast), [text, isLast]);
const heard = () => page.evaluate(() => ui.events.splice(0).map(([name]) => name));

test('a page of the story says one thing, and its button turns it', { skip }, async () => {
  await tell(story.openings.cetus[0], false);
  assert.equal(await page.evaluate(() => ui.menus.open), 'opening');
  assert.equal(await page.textContent('#openingText'), story.openings.cetus[0]);
  assert.equal(await page.textContent('#live'), story.openings.cetus[0], 'screen readers hear it');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), story.next);
  await heard();
  await page.keyboard.press('Enter');
  await page.click('#opening .go');
  assert.deepEqual(await heard(), ['turnPage', 'turnPage']);
  await page.click('#openingSkip');
  await page.keyboard.press('Escape');
  assert.deepEqual(await heard(), ['skipTale', 'skipTale']);
});

test('the last page sets out, and there is nothing left to skip', { skip }, async () => {
  await tell(story.openings.cetus.at(-1), true);
  assert.equal(await page.textContent('#opening .go'), story.swim);
  assert.equal(await page.isVisible('#openingSkip'), false);
});

test('every page of every voyage fits on every screen, below the sky or beside it', { skip }, async () => {
  const flaws = [];
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [667, 375],
    [844, 390],
    [960, 540],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    for (const [voyage, pages] of Object.entries(story.openings))
      for (const [i, text] of pages.entries()) {
        await tell(text, i === pages.length - 1);
        const { top, bottom, wide } = await page.evaluate(() => {
          const words = document.getElementById('openingText').getBoundingClientRect();
          const button = document.querySelector('#opening .go').getBoundingClientRect();
          return { top: words.top, bottom: button.bottom, wide: words.right - words.left };
        });
        if (bottom > height || wide > width || (height > width && top < height * 0.4))
          flaws.push(`${voyage} ${i + 1} on ${width} x ${height}: ${[top, bottom, wide].map(Math.round)}`);
      }
  }
  await page.setViewportSize({ width: 960, height: 540 });
  assert.deepEqual(flaws, []);
});

test('the logbook tells how it began, which parts of the whale are awake, and where the others wait', { skip }, async () => {
  await page.evaluate(() => {
    ui.state.awake.clear();
    ui.state.awake.add('mira');
    ui.scene('logbook');
    document.querySelector('#logbookTabs [data-tab="story"]').click();
  });
  const lines = await page.locator('#entries li b').allTextContents();
  const parts = Object.values(story.parts).map(({ name }) => name);
  assert.deepEqual(lines, [story.book.opening, ...parts, story.book.ending, story.book.sun]);
  assert.equal(await page.locator('.chart .whale').count(), 1, 'the chart shows her too');
  const read = async (id) => {
    await page.click(`#entries [data-id="${id}"]`);
    return page.textContent('#entry');
  };
  for (const text of story.openings.cetus) assert.ok((await read('opening')).includes(text));
  const heart = await read('mira');
  assert.ok(heart.includes(story.parts.mira.memory) && heart.includes(story.parts.mira.stirs) && heart.includes(story.parts.mira.facts[0]));
  const tail = await read('diphda');
  assert.ok(tail.includes(story.book.kept) && tail.includes('fathoms from here') && !tail.includes(story.parts.diphda.memory));
  assert.ok((await read('ending')).includes(story.book.open));
  await page.evaluate(() => {
    ui.state.finished = true;
    ui.scene('logbook');
  });
  const { heading, lines: ending } = texts.finale.cetus;
  const last = await read('ending');
  assert.ok(last.includes(heading) && last.includes(ending(13)[1]), last);
});
