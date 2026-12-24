// What happens on every device: wait for the title, let the whale swim for a while, pause, and see whether everything was kept.
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// milliseconds. Without a graphics card the processor paints the pictures, which takes a while
export const PATIENCE = 600000;
const SWIMS = 30000;

export const pictures = path.resolve(process.argv[2] ?? 'pictures');
mkdirSync(pictures, { recursive: true });

/** page: the game, however it was opened. take(file): how a picture of it is taken there. Throws if anything is wrong */
export async function tryGame(page, take = (file) => page.screenshot({ path: file, type: 'jpeg', quality: 70, timeout: PATIENCE })) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  const began = Date.now();
  const click = (id) => page.evaluate((name) => document.getElementById(name).click(), id);
  await page.waitForFunction(
    () => document.getElementById('view').classList.contains('on') || !document.getElementById('lost').hidden,
    null,
    { timeout: PATIENCE, polling: 500 },
  );
  if (await page.evaluate(() => !document.getElementById('lost').hidden)) {
    await take(path.join(pictures, 'lost.jpg'));
    throw new Error(`there is no picture: ${await page.evaluate(() => document.getElementById('lostText').textContent)}`);
  }
  console.log(`title after ${((Date.now() - began) / 1000).toFixed(1)} s at ${page.url()}`);
  await take(path.join(pictures, 'title.jpg'));
  await click('watch');
  await page.waitForFunction(() => !document.getElementById('hud').classList.contains('away'), null, { timeout: PATIENCE, polling: 500 });
  await page.waitForTimeout(SWIMS);
  await take(path.join(pictures, 'swimming.jpg'));
  await page.evaluate(() => window.goBack());
  await page.waitForFunction(() => !document.getElementById('pause').hidden, null, { timeout: PATIENCE, polling: 500 });
  await take(path.join(pictures, 'pause.jpg'));
  const kept = await page.evaluate(() => Object.keys(localStorage));
  if (!kept.some((key) => key.includes('voyage'))) problems.push(`the voyage was not saved, only ${kept.join(', ') || 'nothing'}`);
  if (problems.length) throw new Error(problems.join('\n'));
  console.log('it starts, swims, pauses and saves');
}
