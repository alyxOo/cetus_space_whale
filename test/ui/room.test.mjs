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
  const company = ['humpback', 'orca', 'dolphin'].map((species) => ({
    species,
    name: `Your ${species}`,
    help: { words: ui.helps(species), state: 'on' },
  }));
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

/** look(page) returns what is wrong on a page. Nothing may be, on any size. which: 'mouse' for computers only */
async function onEverySize(look, which = 'all') {
  const flaws = [];
  for (const { page, sizes } of which === 'mouse' ? pages.slice(1) : pages)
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

test('no mark lies on the names of those who swim with you, however many they are, neither at the edge nor in the picture', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      const flaws = [];
      const kinds = ['humpback', 'bluewhale', 'whaleshark', 'hammerhead'];
      const companions = kinds.map((species) => ({
        species,
        name: 'Scalloped hammerhead',
        help: { words: ui.helps(species), state: 'on' },
      }));
      const target = { name: 'Kaffaljidhma', distance: 94000, behind: false };
      const places = [];
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) places.push([(i / 4 - 1) * 0.94, (j / 4 - 1) * 0.89]);
      for (let angle = 0; angle < 360; angle += 10)
        places.push([Math.cos((angle * Math.PI) / 180) * 9, Math.sin((angle * Math.PI) / 180) * 9]);
      const names = document.getElementById('company');
      for (const picked of [false, true])
        for (const [x, y] of places) {
          ui.hud.forget();
          ui.lay.show({ companions, target: { ...target, x, y, picked } }, 0.6);
          const box = names.getBoundingClientRect();
          const spot = new DOMMatrix(document.getElementById('target').style.transform); // the mark itself has no box
          const isOn = spot.e > box.left - 6 && spot.e < box.right + 6 && spot.f > box.top - 6 && spot.f < box.bottom + 6;
          if (isOn) flaws.push(`${x.toFixed(2)}, ${y.toFixed(2)} at ${spot.e.toFixed(0)}, ${spot.f.toFixed(0)}`);
          for (const clash of ui.lay.clashes(['words', 'arrow'], ['company'])) flaws.push(`${x.toFixed(2)}, ${y.toFixed(2)} ${clash}`);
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

test('the big name of a place has its place for itself', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      const flaws = [];
      for (const [x, y] of [
        [-9, 0.4],
        [9, 0.4],
        [9, 4],
        [-9, 4],
        [0, 9],
        [0, -9],
        [0, 0.4],
      ]) {
        // prettier-ignore
        ui.hud.forget();
        ui.hud.arrive('Kaffaljidhma', 'A frozen shell with a warm sea below. Light seeps through the cracks.');
        ui.hud.say('The ice can be broken now, and there is a sea below', 8);
        ui.lay.show({ target: { name: 'Baten Kaitos', distance: 94000, x, y, behind: false } }, 5);
        for (const clash of ui.lay.clashes(['name'], ['words', 'arrow', 'news', 'lesson'])) flaws.push(`${x}, ${y} ${clash}`);
        ui.lay.show({}, 2);
        if (!ui.lay.isSeen('news')) flaws.push('the news is lost');
      }
      return flaws;
    }),
  ),
);

test('news stand below a lesson, however long it is, and not under it', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      const flaws = [];
      for (const id of ['ram', 'autopilot']) {
        ui.hud.forget();
        ui.lay.show({}, 0.2);
        ui.hud.teach(id);
        ui.hud.say('The fastest winds in the solar system blow on Neptune, up to about 2,000 kilometres an hour.', 30);
        ui.lay.show();
        if (!ui.lay.isSeen('lesson') || !ui.lay.isSeen('news')) flaws.push(`${id}: both should be there`);
        flaws.push(...ui.lay.clashes(['news'], ['lesson', 'tally', 'corner', 'pads', 'song', 'company']).map((clash) => `${id} ${clash}`));
      }
      return flaws;
    }),
  ),
);

test('the names of those who swim with you are not cut short', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      const kinds = ['spermwhale', 'bluewhale', 'hammerhead', 'narwhal', 'dolphin', 'orca', 'humpback', 'whaleshark', 'manta'];
      const names = kinds.map((species) => ({ species, name: 'Scalloped hammerhead', help: { words: ui.helps(species), state: 'ready' } }));
      return [names.slice(0, 3), names.slice(3, 6), names.slice(6)].flatMap(cutShort);
      function cutShort(others) {
        ui.lay.show({ companions: [{ species: 'humpback', name: 'Your calf, still small' }, ...others] });
        const lines = [...document.querySelectorAll('#company li span, #company li small')].filter((e) => e.offsetWidth); // the smallest phones only show who it is
        return (
          lines
            // what stands in a line of text has no width of its own, and Firefox says so with 0
            .filter((e) => (e.clientWidth && e.scrollWidth > e.clientWidth + 1) || e.getClientRects().length > 2)
            .map((e) => `${e.textContent}: ${e.clientWidth} of ${e.scrollWidth} pixels`)
        );
      }
    }),
  ),
);

test('the button that gives back the film camera does not lie over the count of worlds', { skip }, () =>
  onEverySize((page) =>
    page.evaluate(() => {
      ui.state.auto = true;
      ui.lay.show({ isYours: true }, 0.2);
      dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', key: 'x' })); // somebody is there, so the buttons are
      ui.lay.show({ isYours: true }, 0.2);
      return ui.lay.isSeen('corner') ? ui.lay.clashes(['tally'], ['corner']) : ['there are no buttons'];
    }),
  ),
);

test('the name under the mouse does not end at the edge of the window', { skip }, () =>
  onEverySize(
    (page) =>
      page.evaluate(() => {
        const flaws = [];
        for (let x = 0.5; x < 1; x += 0.03) {
          ui.hud.hover({ name: 'Scalloped hammerhead', x, y: 0.5 });
          const { left, right } = document.getElementById('hover').getBoundingClientRect();
          if (left < 0 || right > innerWidth) flaws.push(`at ${x.toFixed(2)} from ${left.toFixed(0)} to ${right.toFixed(0)}`);
        }
        ui.hud.hover(null);
        return flaws;
      }),
    'mouse',
  ),
);
