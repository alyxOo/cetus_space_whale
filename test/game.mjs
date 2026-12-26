// Runs the whole game in Chrome, or in another browser (see test/chrome.mjs), with its clock in our hands: node test/game.mjs test/plays/name.mjs [width height] [key=value ...]
// page=shots/other.html plays another build than shots/test.html
// wait=600 seconds until the game has to be ready, on a machine that is busy with other things
// steady=1 takes chance and real time out of it, so that two runs are the same down to the last number
// The play gets { page, complete(), pastStory(skip), run(seconds, step), shot(name), game(fn, ...args), check(name, ok, value), log } and can press real keys through page.
import fs from 'node:fs';
import path from 'node:path';
import { fingers, isHarmless, launch } from './chrome.mjs';
import { claimSlot } from './slots.mjs';

const root = path.resolve(import.meta.dirname, '..');
const [file, ...rest] = process.argv.slice(2);
const [width = 960, height = 540] = rest.filter((a) => /^\d+$/.test(a)).map(Number);
const options = Object.fromEntries(rest.filter((a) => a.includes('=')).map((a) => a.split('=')));
const name = path.basename(file, '.mjs');
const release = await claimSlot();
const browser = await launch({ real: true });
const context = await browser.newContext({
  viewport: { width, height },
  ...fingers(!!options.touch),
  deviceScaleFactor: Number(options.density ?? 1),
});
const page = await context.newPage();
page.setDefaultTimeout(180000); // without a graphics card a click may have to wait for a slow picture
const problems = [];
page.on('console', (m) => {
  if (m.type() === 'log') console.log('  page:', m.text());
  else if (!isHarmless(m.text())) problems.push(m.type() + ': ' + m.text().slice(0, 1500));
});
page.on('pageerror', (e) => problems.push('PAGE ERROR ' + `${e.message}\n${e.stack}`.slice(0, 1500)));
await page.route('**/*', (route) => {
  const url = new URL(route.request().url());
  if (url.host !== 'game.test') return route.abort();
  const wanted = path.join(root, url.pathname === '/' ? (options.page ?? 'shots/test.html') : url.pathname);
  return fs.existsSync(wanted)
    ? route.fulfill({ body: fs.readFileSync(wanted), contentType: wanted.endsWith('.html') ? 'text/html; charset=utf-8' : undefined })
    : route.fulfill({ status: 404, body: '' });
});
if (options.saved)
  await page.addInitScript(
    (saved) => Object.entries(JSON.parse(saved)).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v))),
    options.saved,
  );
if (options.steady) await page.addInitScript(steady);
const began = Date.now();
await page.goto('http://game.test/' + (options.hash ?? ''));
const ready = await page
  .waitForFunction(() => window.game?.state.mode === 'title' && document.querySelector('canvas').classList.contains('on'), null, {
    timeout: Number(options.wait ?? 240) * 1000,
    polling: 200,
  })
  .then(() => true)
  .catch(() => false);
if (ready) console.log(`ready after ${((Date.now() - began) / 1000).toFixed(1)} s`);
else problems.push('NEVER READY');
const game = (fn, ...args) => page.evaluate(fn, ...args);
const tools = {
  page,
  options,
  game,
  log: console.log,
  /** Says whether something is as it should be. If it is not, the whole play fails. value: what was found instead */
  check(what, ok, value = '') {
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${typeof value === 'string' ? value : JSON.stringify(value)}`);
    if (!ok) problems.push('FAILED ' + what);
  },
  /** waits until everything that gets ready behind the title is there */
  complete: () => game(() => (window.game.hold(true), window.game.complete)),
  /** advances the game without drawing */
  run: (seconds, step = 1 / 30) =>
    game(
      ({ seconds, step }) => {
        window.game.hold(true);
        for (let t = 0; t < seconds; t += step) window.game.tick(step);
      },
      { seconds, step },
    ),
  /** A voyage has just been begun with a button. Its story comes first, unless that was told before. skip(): how it is skipped */
  async pastStory(skip = () => page.locator('#openingSkip').click()) {
    const modeIs = (...modes) =>
      page.waitForFunction((modes) => modes.includes(window.game.state.mode), modes, { timeout: 200000, polling: 200 });
    await modeIs('opening', 'play');
    if ((await game(() => window.game.state.mode)) === 'opening') await skip();
    await modeIs('play');
  },
  /** draws one picture and saves it, with the page around it unless bare */
  async shot(shotName, { bare = false } = {}) {
    const target = path.join(root, 'shots', `${name}-${shotName}.jpg`);
    if (bare) {
      const data = await game(() => {
        window.game.draw();
        return document.querySelector('canvas').toDataURL('image/jpeg', 0.9);
      });
      fs.writeFileSync(target, Buffer.from(data.split(',')[1], 'base64'));
    } else {
      await game(() => {
        window.game.draw();
      });
      await page.screenshot({ path: target, type: 'jpeg', quality: 88 });
    }
  },
};
try {
  if (ready) await (await import(path.resolve(root, file))).default(tools);
  else await page.screenshot({ path: path.join(root, 'shots', `${name}-stuck.jpg`), type: 'jpeg' });
} catch (error) {
  problems.push('PLAY FAILED ' + error.stack.slice(0, 1200));
}
console.log([...new Set(problems)].join('\n') || 'console clean');
await browser.close();
release();
process.exit(problems.length ? 1 : 0);

/** Runs in the page before the game. Chance numbers and dates start the same every time, there is no sound card and no picture that nobody asked for */
function steady() {
  const real = performance.now.bind(performance);
  let time = null; // milliseconds, or null while the game loads
  let seed = 1;
  performance.now = () => time ?? real();
  Date.now = () => 1.79e12 + Math.floor(time ?? 0);
  Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  delete window.AudioContext;
  delete window.webkitAudioContext;
  window.requestAnimationFrame = () => 0;
  let kept = 1e6;
  window.steady = {
    /** on: time only goes on with step(). Off: real time, for loading */
    run(on) {
      if (on) time = kept;
      else [kept, time] = [time ?? kept, null];
    },
    step: (ms) => (time += ms),
  };
}
