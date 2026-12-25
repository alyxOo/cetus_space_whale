// Takes pictures of the interface. usage: node test/ui/look.mjs scene,scene,... [size,size,...] [background] [new]
// sizes: tiny small phone side tablet laptop desktop wide. Pictures go to shots/ui-<scene>-<size>.jpg. new: nothing is saved yet
import path from 'node:path';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

const SIZES = {
  small: [320, 568],
  tiny: [320, 533],
  phone: [390, 844],
  side: [844, 390],
  tablet: [768, 1024],
  laptop: [1366, 768],
  desktop: [1920, 1080],
  wide: [2560, 1080],
};
const TOUCH = new Set(['tiny', 'small', 'phone', 'side', 'tablet']);
const SAVED = {
  logbook: {
    worlds: {
      diphda: { name: 'Diphda', voyage: 'cetus' },
      tauCeti: { name: 'Tau Ceti', voyage: 'cetus' },
      etaCeti: { name: 'Eta Ceti', voyage: 'cetus' },
    },
    animals: { orca: 3, dolphin: 2, manta: 0, whaleshark: 1 },
    phenomena: { galaxy: true },
  },
  'voyage-cetus': {
    awake: ['diphda', 'tauCeti', 'etaCeti'],
    visited: ['diphda', 'tauCeti', 'etaCeti', 'thetaCeti'],
    krill: 1210,
    seconds: 900,
  },
  last: { voyage: 'cetus', seed: 1, species: 'orca' },
};
const [scenes, sizes = 'laptop', background = 'swimming.jpg', fresh] = process.argv.slice(2);
const problems = [];
await claimSlot();
const html = await createPage();
for (const size of sizes.split(',')) {
  const { browser, page } = await open(html, { size: SIZES[size], touch: TOUCH.has(size), saved: fresh ? {} : SAVED, problems });
  await page.evaluate((file) => ui.paintBackground('/' + file), background);
  if (!fresh) await page.evaluate(() => ['diphda', 'tauCeti', 'etaCeti'].forEach((id) => ui.state.awake.add(id)));
  for (const scene of scenes.split(',')) {
    await page.evaluate((name) => ui.scene(name), scene);
    if (scene === 'mark') await page.mouse.move(400, 300); // or its name would be hidden together with the mouse
    await page.waitForTimeout(scene === 'arrival' || scene === 'news' || scene === 'talk' || scene === 'steer' ? 1500 : 700);
    // what sticks out of the screen, and words that are too small
    const flaws = await page.evaluate(() => {
      const list = [];
      for (const e of document.querySelectorAll('#hud *, #menus *')) {
        if (!e.checkVisibility({ checkOpacity: true }) || e.closest('.away, svg, .marker, #panel, #panelEdge')) continue;
        const box = e.getBoundingClientRect();
        if (box.width && (box.left < -1 || box.right > innerWidth + 1))
          list.push(`${e.tagName} ${e.id || e.className} from ${Math.round(box.left)} to ${Math.round(box.right)}`);
        const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (own && parseFloat(getComputedStyle(e).fontSize) < 13)
          list.push(`small words ${e.textContent.slice(0, 30)} ${getComputedStyle(e).fontSize}`);
      }
      return [...new Set(list)].slice(0, 8);
    });
    if (flaws.length) console.log(scene, size, flaws.join(' | '));
    await page.screenshot({ path: path.join(import.meta.dirname, `../../shots/ui-${scene}-${size}.jpg`), type: 'jpeg', quality: 88 });
  }
  await browser.close();
}
console.log([...new Set(problems)].join('\n') || 'console clean');
process.exit(problems.length ? 1 : 0);
