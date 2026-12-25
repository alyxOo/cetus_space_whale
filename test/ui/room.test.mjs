// Whether everything on the display has room, on every size of screen: nothing covers anything else, and no name is cut off at the edge.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

/** phones upright, one with the bars of its browser, on their side, and tablets */
const GLASS = [
  [390, 844],
  [390, 664],
  [320, 568],
  [844, 390],
  [667, 375],
  [768, 1024],
  [1180, 820],
];
const DESK = [
  [1366, 768],
  [960, 540],
  [683, 384],
];
const problems = [];
const pages = [];

/** puts tools into the page: from now on the display only moves when a test says so, and boxes can be compared */
function prepare() {
  const { ui } = window;
  const company = ['humpback', 'orca', 'dolphin'].map((species) => ({ species, name: `Your ${species}` }));
  const usual = { song: 46, songNeeded: 60, sleeper: 'Mira', mouth: 'open', singing: false, hearing: null, target: null, talk: null };
  const parts = {
    ...{
      tally: '#tally p',
      corner: '#corner button',
      pads: '#pads button',
      song: '#song',
      company: '#company',
      news: '#news',
      lesson: '#lesson',
    },
    ...{ name: '#arrival b, #arrival span', words: '#target p', arrow: '#target .arrow', who: '#talk p', dots: '#talk .trust i' },
  };
  const isSeen = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
  const boxesOf = (part) =>
    [...document.querySelectorAll(parts[part])].filter(isSeen).map((e) => {
      if (part !== 'name' && part !== 'tally') return e.getBoundingClientRect();
      const range = document.createRange(); // the words alone, their element may be wider
      range.selectNodeContents(e);
      return range.getBoundingClientRect();
    });
  ui.lay = {
    isSeen: (part) => boxesOf(part).length > 0,
    boxesOf: (part) => boxesOf(part).map(({ left, right, top, bottom }) => ({ left, right, top, bottom })),
    /** a clean display that swims for a second with this in view */
    show(view = {}, seconds = 1) {
      for (let i = 0; i < seconds * 20; i++) ui.hud.update(0.05, { ...usual, companions: company, ...view });
    },
    /** by how many pixels, sideways and up and down, some parts lie over others: ['words over pads 12 x 30'] */
    clashes(some, others) {
      const list = [];
      for (const one of some)
        for (const a of boxesOf(one)) {
          if (a.left < -1 || a.right > innerWidth + 1) list.push(`${one} cut off from ${Math.round(a.left)} to ${Math.round(a.right)}`);
          for (const other of others)
            for (const b of boxesOf(other)) {
              const [wide, high] = [
                Math.min(a.right, b.right) - Math.max(a.left, b.left),
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
              ];
              if (wide > 2 && high > 2) list.push(`${one} over ${other} ${Math.round(wide)} x ${Math.round(high)}`);
            }
        }
      return [...new Set(list)];
    },
  };
  const style = document.createElement('style');
  style.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }';
  document.head.append(style);
}

before(async () => {
  if (skip) return;
  await claimSlot();
  const html = await createPage();
  for (const [sizes, touch] of [
    [GLASS, true],
    [DESK, false],
  ]) {
    const { browser, page } = await open(html, { size: sizes[0], touch, problems });
    await page.evaluate(prepare);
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
  for (const { page, sizes } of pages.slice(0, which === 'glass' ? 1 : 2))
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => {
        ui.state.auto = false;
        ui.scene('full');
        ui.state.mode = 'halt'; // the page of the lab stands still, and the test has the clock
        ui.hud.forget();
      });
      for (const flaw of await look(page)) flaws.push(`${width} x ${height}: ${flaw}`);
    }
  assert.deepEqual(flaws, []);
}

test('a marker keeps off everything else, wherever the way leads', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      const flaws = [];
      const target = { name: 'Kaffaljidhma', distance: 94000, behind: false };
      const others = ['tally', 'corner', 'pads', 'song', 'company', 'news', 'lesson'];
      const look = (where) => {
        for (const clash of ui.lay.clashes(['words', 'arrow'], others)) flaws.push(`${where} ${clash}`);
      };
      for (const line of ['', 'Orcas are swimming with you'])
        for (let angle = 0; angle < 360; angle += 15) {
          ui.hud.forget();
          if (line) ui.hud.say(line, 30);
          const [x, y] = [Math.cos((angle * Math.PI) / 180) * 9, Math.sin((angle * Math.PI) / 180) * 9];
          ui.lay.show({ target: { ...target, x, y } });
          look(`${angle} degrees${line && ', with news'}`);
        }
      return flaws;
    }),
  ),
);

test('a marker in the picture is readable up to the edges, and whoever listens too', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      const flaws = [];
      const target = { name: 'The edge of the solar wind', distance: 94000, behind: false };
      const talk = { name: 'Scalloped hammerhead', trust: 0.4 };
      for (let i = 0; i <= 8; i++)
        for (let j = 0; j <= 8; j++) {
          const place = { x: (i / 4 - 1) * 0.94, y: (j / 4 - 1) * 0.89 };
          ui.hud.forget();
          ui.lay.show({ target: { ...target, ...place } }, 0.6);
          // whatever stands in the picture right behind the names of your company cannot be moved
          for (const clash of ui.lay.clashes(['words', 'arrow'], ['pads', 'song', 'corner']))
            flaws.push(`${JSON.stringify(place)} ${clash}`);
          ui.hud.say('Orcas are swimming with you', 9);
          ui.lay.show({ target: { ...target, x: 0.1, y: 0.1 }, talk: { ...talk, ...place } }, 0.6);
          for (const clash of ui.lay.clashes(['who', 'dots'], ['words', 'news', 'pads', 'song', 'corner', 'company']))
            flaws.push(`${JSON.stringify(place)} ${clash}`);
        }
      return flaws;
    }),
  ),
);
