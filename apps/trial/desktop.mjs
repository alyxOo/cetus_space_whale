// Starts the packed desktop app, plays and quits: node desktop.mjs [folder for pictures]. On Linux without a screen it needs xvfb-run around it
import { spawn } from 'node:child_process';
import { globSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { tryGame } from './game.mjs';

const PORT = 9333;
const DIST = path.join(import.meta.dirname, '../desktop/dist');
const PROGRAMS = {
  linux: 'linux-unpacked/cetus-space-whale',
  win32: 'win-unpacked/Cetus Space Whale.exe',
  darwin: 'mac*/Cetus Space Whale.app/Contents/MacOS/Cetus Space Whale',
};
const programs = globSync(PROGRAMS[process.platform], { cwd: DIST });
if (!programs.length) throw new Error('nothing to try, run `npm run pack` in apps/desktop first');
// a Mac gets one app for each kind of processor, and the name of the folder tells which one is for those of Apple
const isApple = (name) => name.includes('arm64');
const program = programs.find((name) => isApple(name) === (process.arch === 'arm64')) ?? programs[0];
const flags = [`--remote-debugging-port=${PORT}`, '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'];
if (process.platform === 'linux') flags.push('--no-sandbox'); // the machines of GitHub do not allow it without an installed profile
const running = spawn(path.join(DIST, program), flags, { stdio: 'inherit' });
const ended = new Promise((done) => running.on('exit', done));

async function connect() {
  for (const began = Date.now(); Date.now() - began < 90000; await new Promise((go) => setTimeout(go, 500)))
    try {
      return await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
    } catch {
      /* not there yet */
    }
  throw new Error('the app does not answer');
}
try {
  const [context] = (await connect()).contexts();
  const page = context.pages()[0] ?? (await context.waitForEvent('page'));
  await tryGame(page, { mayBeBlind: process.platform === 'darwin' }); // the Macs that GitHub lends have no graphics
  await page.evaluate(() => window.app.quit());
  const code = await Promise.race([ended, new Promise((go) => setTimeout(go, 30000, 'still running'))]);
  if (code !== 0) throw new Error(`the app ended with ${code}`);
  console.log('and quits');
} finally {
  running.kill();
}
process.exit(0);
