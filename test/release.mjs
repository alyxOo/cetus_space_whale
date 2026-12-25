// Opens the finished index.html the way a visitor does, with its maps and service worker: node test/release.mjs [file]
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
const browser = await launch({ real: true });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(240000); // without a graphics card a click may have to wait for a slow picture
const problems = [];
const asked = [];
page.on('console', (m) => m.type() !== 'log' && !isHarmless(m.text()) && problems.push(m.type() + ': ' + m.text().slice(0, 600)));
page.on('pageerror', (e) => problems.push('PAGE ERROR ' + e.stack.slice(0, 900)));
page.on('request', (r) => asked.push(r.url()));
await page.goto(`${home}/${process.argv[2] ?? ''}`);
const began = Date.now();
await page.waitForFunction(() => document.querySelector('canvas').classList.contains('on'));
console.log('ready after', ((Date.now() - began) / 1000).toFixed(1), 's');
await page.locator('#start').click();
await page.waitForTimeout(9000);
await page.screenshot({ path: path.join(root, 'shots/release.jpg'), type: 'jpeg' });
console.log('asked for', [...new Set(asked.map((u) => new URL(u).pathname))].join(' '));
console.log(
  'other hosts',
  asked.filter((u) => !u.startsWith(home) && !u.startsWith('blob:') && !u.startsWith('data:')).join(' ') || 'none',
);
console.log([...new Set(problems)].join('\n') || 'console clean');
await browser.close();
release();
process.exit(problems.length ? 1 : 0);
