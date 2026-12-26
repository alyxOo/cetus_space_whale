// What the logbook says about places has to be true: how far they are, where to look, and who lives there. With the real worlds of Cetus.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { greatSunOf, PHENOMENA } from '../../src/data/phenomena.js';
import { texts } from '../../src/data/texts.js';
import { VOYAGES } from '../../src/data/voyages.js';
import { isMissing as skip } from '../chrome.mjs';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

const plain = ({ x, y, z }) => ({ x, y, z });
const { id, homes, main } = VOYAGES.cetus;
const bodies = VOYAGES.cetus.bodies.map(({ at, line, ...body }) => ({ ...body, position: plain(at), gloss: line, sleeps: true }));
/** as world/phenomena.js hands them over. A shower that does not fall waits far away from everything, see world/phenomena/meteors.js */
const sights = [...PHENOMENA.cetus, ...greatSunOf(VOYAGES.cetus)].map(({ position, ...sight }) => ({
  ...sight,
  position: sight.kind === 'meteors' ? { x: 0, y: 1e8, z: 0 } : plain(position ?? { x: 5000, y: 0, z: 9000 }),
}));

let browser;
let page;
const problems = [];
before(async () => {
  if (skip) return;
  await claimSlot();
  ({ browser, page } = await open(await createPage(), { size: [1200, 700], problems }));
});
after(async () => {
  await browser?.close();
  assert.deepEqual(problems, []);
});

/** opens the logbook in the middle of a voyage, with an entry of one of its lists. known: ids of worlds that were found. Returns what stands there */
const openAt = (tab, entry, known = []) =>
  page.evaluate(
    ({ voyage, sights, tab, entry, known }) => {
      Object.assign(ui.logbook, { worlds: Object.fromEntries(known.map((id) => [id, {}])) });
      ui.scene('logbook'); // you are at 9000, 1000, 12000
      ui.menus.setVoyage(voyage, sights);
      ui.menus.show('logbook');
      document.querySelector(`#logbookTabs [data-tab="${tab}"]`).click();
      const line = document.querySelector(`#entries [data-id="${entry}"]`);
      line.click();
      return {
        line: line.querySelector('small').textContent,
        words: [...document.querySelectorAll('#entry .line')].map((e) => e.textContent),
        canSwim: !!document.querySelector('#entry .plate'),
        marks: document.querySelectorAll('.chart .spot').length,
      };
    },
    { voyage: { id, homes, main, bodies }, sights, tab, entry, known },
  );

test('nobody is sent to a meteor shower, because it comes to you', { skip }, async () => {
  const { line, words, canSwim, marks } = await openAt('phenomena', 'meteors');
  assert.equal(line, '', 'it has no distance');
  assert.deepEqual(words, [texts.logbook.comes]);
  assert.equal(canSwim, false);
  assert.equal(marks, bodies.length + sights.length - 1, 'and no mark on the chart');
});

test(
  'the great sun stands at the rim of the chart and makes nothing else smaller, and its page is the last one of the story',
  { skip },
  async () => {
    const { canSwim } = await openAt('phenomena', 'greatSun');
    assert.equal(canSwim, true);
    const { width, height, spread, sun } = await page.evaluate(() => {
      const chart = /** @type {SVGSVGElement} */ (document.querySelector('.chart'));
      const placeOf = (mark) => [Number(mark.getAttribute('cx')), Number(mark.getAttribute('cy'))];
      const marks = [...chart.querySelectorAll('circle:not(.spot, .picked)')].map(placeOf);
      const [width, height] = chart.getAttribute('viewBox').split(' ').slice(2).map(Number);
      const reach = (axis) => Math.max(...marks.map((m) => m[axis])) - Math.min(...marks.map((m) => m[axis]));
      return { width, height, spread: [reach(0) / width, reach(1) / height], sun: placeOf(chart.querySelector('.picked')) };
    });
    assert.ok(Math.max(...spread) > 0.75, `the worlds fill the chart: ${spread}`);
    const toRim = Math.min(sun[0], width - sun[0], sun[1], height - sun[1]);
    assert.ok(toRim < 16, `${toRim} pixels from the rim`);
    const last = () => page.evaluate(() => [...document.querySelectorAll('#entries [data-id]')].at(-1).dataset.id);
    const { words } = await openAt('story', 'greatSun');
    assert.equal(await last(), 'greatSun');
    assert.equal(words[0], texts.story.sun.calls);
  },
);

test('a world is as far away as the display says: to its ground, not to its middle', { skip }, async () => {
  const world = bodies.find((body) => body.id === 'menkar');
  const far = Math.hypot(world.position.x - 9000, world.position.y - 1000, world.position.z - 12000) - world.radius;
  const fathoms = Number(((far * 1.1) / 1.83).toPrecision(2)).toLocaleString('en-US');
  const { line, words } = await openAt('worlds', 'menkar');
  assert.equal(line, `${fathoms} fathoms`);
  assert.ok(words[0].includes(`about ${fathoms} fathoms`), words[0]);
});

test('only where animals live somebody comes home when it wakes up', { skip }, async () => {
  assert.ok((await openAt('worlds', 'diphda', ['diphda'])).words.includes(texts.logbook.awaken), 'dolphins live there');
  assert.ok(homes.bluewhale.includes('menkar') && !Object.values(homes).includes('menkar'), 'nomads only rest there on their way');
  assert.ok(!(await openAt('worlds', 'menkar', ['menkar'])).words.includes(texts.logbook.awaken));
});
