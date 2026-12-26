// Opens the finished index.html the way a visitor does, with its maps and service worker, swims, pauses and comes back: node test/release.mjs [file]
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { isHarmless, launch } from './chrome.mjs';
import { claimSlot } from './slots.mjs';

const root = path.resolve(import.meta.dirname, '..');
// a port of its own, or this would look at whatever somebody else serves on this machine
const server = spawn('node', [path.join(root, 'serve.mjs')], { env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
process.on('exit', () => server.kill());
const home = String((await once(server.stdout, 'data'))[0]).trim();
const release = await claimSlot();
const browser = await launch({ real: true, loud: false });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(240000); // without a graphics card a click may have to wait for a slow picture
const problems = [];
const asked = [];
page.on('console', (m) => m.type() !== 'log' && !isHarmless(m.text()) && problems.push(m.type() + ': ' + m.text().slice(0, 600)));
page.on('pageerror', (e) => problems.push('PAGE ERROR ' + `${e.message}\n${e.stack}`.slice(0, 900)));
page.on('request', (r) => asked.push(r.url()));
await page.addInitScript(() => {
  window.desks = []; // every sound desk of the page
  window.AudioContext = class extends AudioContext {
    constructor(...options) {
      super(...options);
      window.desks.push(this);
    }
  };
});
await page.goto(`${home}/${process.argv[2] ?? ''}`);
async function title() {
  const began = Date.now();
  const isThere = () => document.querySelector('canvas').classList.contains('on') || !document.getElementById('lost').hidden;
  await page.waitForFunction(isThere);
  const lost = await page.evaluate(() => !document.getElementById('lost').hidden && document.getElementById('lostText').textContent);
  if (lost) throw new Error('there is no picture: ' + lost);
  console.log('ready after', ((Date.now() - began) / 1000).toFixed(1), 's');
}
await title();
await page.locator('#start').click();
await page.locator('#openingSkip').click(); // its story
await page.waitForTimeout(9000);
await page.screenshot({ path: path.join(root, 'shots/release.jpg'), type: 'jpeg', quality: 60 });
const sound = await page.evaluate(() => window.desks.map(({ state }) => state).join(' ') || 'none');
console.log('sound after the click:', sound);
if (sound !== 'running') problems.push('there is no sound');
await page.keyboard.press('KeyP');
await page.waitForFunction(() => !document.getElementById('pause').hidden, null, { timeout: 60000 });
const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('cetus2-voyage-cetus') ?? 'null'));
console.log('kept of the voyage', JSON.stringify(await kept()));
if (!(await kept())) problems.push('the voyage was not kept');
await page.reload();
await title();
console.log('asked for', [...new Set(asked.map((u) => new URL(u).pathname))].join(' '));
console.log(
  'other hosts',
  asked.filter((u) => !u.startsWith(home) && !u.startsWith('blob:') && !u.startsWith('data:')).join(' ') || 'none',
);
console.log([...new Set(problems)].join('\n') || 'console clean');
await browser.close();
release();
process.exit(problems.length ? 1 : 0);
