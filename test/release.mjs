// Opens the finished index.html the way a visitor does, with its maps and service worker: node test/release.mjs [file]
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';
import { claimSlot } from './slots.mjs';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');

const root = path.resolve(import.meta.dirname, '..');
const server = spawn('node', [path.join(root, 'serve.mjs')], { stdio: 'ignore' });
const release = await claimSlot();
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const problems = [];
const asked = [];
page.on(
  'console',
  (m) => m.type() !== 'log' && !/GPU stall|ReadPixels/.test(m.text()) && problems.push(m.type() + ': ' + m.text().slice(0, 600)),
);
page.on('pageerror', (e) => problems.push('PAGE ERROR ' + e.stack.slice(0, 900)));
page.on('request', (r) => asked.push(r.url()));
await page.goto('http://localhost:8080/' + (process.argv[2] ?? ''));
const began = Date.now();
await page.waitForFunction(() => document.querySelector('canvas').classList.contains('on'), null, { timeout: 240000 });
console.log('ready after', ((Date.now() - began) / 1000).toFixed(1), 's');
await page.locator('#start').click();
await page.waitForTimeout(9000);
await page.screenshot({ path: path.join(root, 'shots/release.jpg'), type: 'jpeg' });
console.log('asked for', [...new Set(asked.map((u) => new URL(u).pathname))].join(' '));
console.log(
  'other hosts',
  asked.filter((u) => !u.startsWith('http://localhost:8080') && !u.startsWith('blob:') && !u.startsWith('data:')).join(' ') || 'none',
);
console.log([...new Set(problems)].join('\n') || 'console clean');
await browser.close();
server.kill();
release();
process.exit(0);
