// Whether the pages of the menus can be read and pressed, on every size of screen: no words are cut off or run into others, whatever has the focus is in sight,
// and a finger can hit every button.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

const GLASS = [
  [390, 844],
  [320, 568],
  [667, 375],
  [740, 360],
  [812, 375],
  [844, 390],
  [768, 1024],
];
const DESK = [
  [1366, 768],
  [960, 540],
  [683, 384],
  [2560, 1080],
];
/** somebody who has met every kind of animal and swims as the last one, in the last of the three voyages */
const SAVED = {
  logbook: {
    worlds: {},
    animals: { bluewhale: 1, spermwhale: 0, orca: 2, dolphin: 2, narwhal: 1, whaleshark: 0, hammerhead: 1, manta: 3 },
    phenomena: {},
  },
  last: { voyage: 'endless', seed: 777, species: 'manta' },
  'voyage-endless-777': { awake: ['e777-a'], visited: ['e777-a'], krill: 3, seconds: 300 },
};
const problems = [];
const pages = [];

before(async () => {
  if (skip) return;
  await claimSlot();
  const html = await createPage();
  for (const [sizes, touch] of [
    [GLASS, true],
    [DESK, false],
  ]) {
    const { browser, page } = await open(html, { size: sizes[0], touch, saved: SAVED, problems });
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
    pages.push({ browser, page, sizes });
  }
});
after(async () => {
  for (const { browser } of pages) await browser.close();
  assert.deepEqual(problems, []);
});

/** look(page) returns what is wrong on a page. Nothing may be, on any size. which: 'glass' for fingers only */
async function onEverySize(look, which = 'all') {
  const flaws = [];
  for (const { page, sizes } of which === 'glass' ? pages.slice(0, 1) : pages)
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      for (const flaw of await look(page)) flaws.push(`${width} x ${height}: ${flaw}`);
    }
  assert.deepEqual(flaws, []);
}

test('no name of an animal lies over the dots below it', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      ui.scene('animals');
      const flaws = [];
      for (const tile of document.querySelectorAll('.beast')) {
        const dots = tile.querySelector('.trust');
        const words = document.createRange();
        words.selectNodeContents(tile.querySelector('b'));
        const over = dots ? words.getBoundingClientRect().bottom - dots.getBoundingClientRect().top : 0;
        if (over > 1) flaws.push(`${tile.textContent} by ${over.toFixed(0)} pixels`);
      }
      return flaws;
    }),
  ),
);
