// Puts the page together the way build.mjs does, but with lab/ui.js instead of the game
import fs from 'node:fs';
import path from 'node:path';
import { makePage } from '../../tools/page.mjs';
import { fingers, isHarmless, launch } from '../chrome.mjs';

const root = path.resolve(import.meta.dirname, '../..');
export const createPage = () => makePage({ entry: 'lab/ui.js', testing: true });

/** waits for one of the two places on this small machine, see test/lab.mjs */
export async function takeSlot() {
  for (;;) {
    for (const k of [1, 2])
      try {
        const slot = '/tmp/lab-slot-' + k;
        fs.mkdirSync(slot);
        process.on('exit', () => fs.rmSync(slot, { recursive: true, force: true }));
        for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));
        return;
      } catch {
        /* taken */
      }
    await new Promise((r) => setTimeout(r, 400));
  }
}

/** a browser that sees nothing but this page and the pictures in docs/. saved: what localStorage holds before the page starts */
export async function open(html, { size, touch = false, saved = {}, scale = 1, problems = [], backgrounds = path.join(root, 'docs') }) {
  const browser = await launch();
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] },
    ...fingers(touch),
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !isHarmless(m.text()) && problems.push(m.text().slice(0, 600)));
  page.on('pageerror', (e) => problems.push('PAGE ERROR ' + e.stack.slice(0, 900)));
  await page.addInitScript((entries) => {
    try {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem('cetus2-' + key, JSON.stringify(value));
    } catch {
      /* not this page */
    }
  }, saved);
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.host !== 'lab.test') return (problems.push('asked the internet for ' + url), route.abort());
    if (url.pathname === '/') return route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' });
    const file = path.join(backgrounds, path.basename(url.pathname));
    return fs.existsSync(file) ? route.fulfill({ body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: '' });
  });
  await page.goto('http://lab.test/');
  await page.waitForFunction(() => window.ui);
  await page.evaluate(() => document.fonts.ready);
  return { browser, page, problems };
}
