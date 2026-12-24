// Starts the packed app like a user, waits for the title, lets the whale swim for a while and closes it again: node try.mjs [folder for pictures]
// On a machine without a graphics card the pictures are painted by the processor, which takes a while. Linux needs xvfb-run around it there
import { spawn } from 'node:child_process';
import { existsSync, globSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 9333;
const PATIENCE = 300000; // milliseconds
const PROGRAMS = {
  linux: 'dist/linux-unpacked/cetus-space-whale',
  win32: 'dist/win-unpacked/Cetus Space Whale.exe',
  darwin: 'dist/mac*/Cetus Space Whale.app/Contents/MacOS/Cetus Space Whale',
};
const pictures = path.resolve(process.argv[2] ?? 'dist/pictures');
mkdirSync(pictures, { recursive: true });

const [program] = globSync(PROGRAMS[process.platform], { cwd: import.meta.dirname }).map((file) => path.join(import.meta.dirname, file));
if (!program || !existsSync(program)) throw new Error('nothing to try, run `npm run pack` first');
const flags = [`--remote-debugging-port=${PORT}`, '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
if (process.platform === 'linux') flags.push('--no-sandbox'); // the machines of GitHub do not allow it without an installed profile
const running = spawn(program, flags, { stdio: 'inherit' });
const ended = new Promise((done) => running.on('exit', done));

async function connect() {
  for (const began = Date.now(); Date.now() - began < 60000; await new Promise((go) => setTimeout(go, 500)))
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
    } catch {
      /* not there yet */
    }
  throw new Error('the app does not answer');
}
try {
  const browser = await connect();
  const page = browser.contexts()[0].pages()[0] ?? (await browser.contexts()[0].waitForEvent('page'));
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  const began = Date.now();
  await page.waitForFunction(() => document.getElementById('view').classList.contains('on'), null, { timeout: PATIENCE, polling: 500 });
  console.log(`title after ${((Date.now() - began) / 1000).toFixed(1)} s at ${page.url()}`);
  await page.screenshot({ path: path.join(pictures, `${process.platform}-title.jpg`), type: 'jpeg', quality: 80, timeout: PATIENCE });
  const click = (id) => page.evaluate((name) => document.getElementById(name).click(), id);
  await click('watch');
  await page.waitForTimeout(20000);
  await page.screenshot({ path: path.join(pictures, `${process.platform}-swimming.jpg`), type: 'jpeg', quality: 80, timeout: PATIENCE });
  const kept = await page.evaluate(() => Object.keys(localStorage));
  if (!kept.length) problems.push('nothing was saved');
  if (problems.length) throw new Error(problems.join('\n'));
  await page.evaluate(() => window.app.quit());
  const code = await Promise.race([ended, new Promise((go) => setTimeout(go, 20000, 'still running'))]);
  if (code !== 0) throw new Error(`the app ended with ${code}`);
  console.log('it starts, swims, saves and quits');
} finally {
  running.kill();
}
process.exit(0);
