// What happens on every device: wait for the title, let the whale swim for a while, pause, and see whether everything was kept.
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// milliseconds. Without a graphics card the processor paints the pictures, which takes a while
export const PATIENCE = 600000;
const SWIMS = 30000;
const TELLS = 15000; // from one word about the progress to the next

export const pictures = path.resolve(process.argv[2] ?? 'pictures');
mkdirSync(pictures, { recursive: true });

/** What the page keeps when the graphics are turned down as far as they go, for devices that only pretend to have a graphics card */
export const WEAK = {
  quality: 'own',
  graphics: { resolution: 0.5, detail: 'low', clouds: 'low', edges: 'off', glow: 'off', shafts: false, film: false },
};

/**
 * page: the game, however it was opened. take(file): how a picture of it is taken there. mayBeBlind: this machine may have no graphics at all, and then the
 * page only has to say so. Throws if anything is wrong
 */
export async function tryGame(
  page,
  { take = (file) => page.screenshot({ path: file, type: 'jpeg', quality: 70, timeout: PATIENCE }), mayBeBlind = false } = {},
) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  const began = Date.now();
  const seconds = () => `${((Date.now() - began) / 1000).toFixed(0)} s`;
  const isShown = (id) => page.evaluate((name) => !document.getElementById(name).hidden, id);
  const textOf = (id) => page.evaluate((name) => document.getElementById(name).textContent, id);
  const click = (id) => page.evaluate((name) => document.getElementById(name).click(), id);
  /** asks again and again until it is so, and tells meanwhile what the page is doing */
  async function until(test, what) {
    for (let told = Date.now(); !(await page.evaluate(test)); await page.waitForTimeout(500)) {
      if (Date.now() - began > PATIENCE) throw new Error(`${what} did not come within ${seconds()}\n${problems.join('\n')}`);
      if (Date.now() - told < TELLS) continue;
      told = Date.now();
      console.log(`  ${seconds()}: waiting for ${what}. ${await textOf('loadingText')}`);
    }
  }
  await until(() => document.getElementById('view').classList.contains('on') || !document.getElementById('lost').hidden, 'the title');
  if (await isShown('lost')) {
    await take(path.join(pictures, 'lost.jpg'));
    const reason = await textOf('lostText');
    if (!mayBeBlind) throw new Error(`there is no picture: ${reason}`);
    return console.log(`it starts, but nobody can see the game on this machine: ${reason}`);
  }
  console.log(`title after ${seconds()} at ${page.url()}`);
  await take(path.join(pictures, 'title.jpg'));
  await click('watch');
  await until(() => !document.getElementById('opening').hidden, 'the story');
  await take(path.join(pictures, 'story.jpg'));
  await click('openingSkip');
  await until(() => !document.getElementById('hud').classList.contains('away'), 'the water');
  await page.waitForTimeout(SWIMS);
  await take(path.join(pictures, 'swimming.jpg'));
  await page.evaluate(() => window.goBack());
  await until(() => !document.getElementById('pause').hidden, 'the pause');
  await take(path.join(pictures, 'pause.jpg'));
  const kept = await page.evaluate(() => Object.keys(localStorage));
  if (!kept.some((key) => key.includes('voyage'))) problems.push(`the voyage was not saved, only ${kept.join(', ') || 'nothing'}`);
  if (problems.length) throw new Error(problems.join('\n'));
  console.log(`it starts, swims, pauses and saves, all in ${seconds()}`);
}
