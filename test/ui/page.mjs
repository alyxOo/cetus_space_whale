// Puts the page together the way build.mjs does, but with lab/ui.js instead of the game
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');

const root = path.resolve(import.meta.dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

export async function createPage() {
  const bundle = await build({
    entryPoints: [path.join(root, 'lab/ui.js')],
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    logLevel: 'warning',
  });
  return read('src/index.html')
    .replace('<!--INSTALL-->', '')
    .replace('<!--STYLE-->', () => `<style>${read('src/fonts.css')}${read('src/style.css')}</style>`)
    .replace('<!--SCRIPT-->', () => `<script type="module">${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
}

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

/** a browser that sees nothing but this page and the old screenshots. saved: what localStorage holds before the page starts */
export async function open(html, { size, touch = false, saved = {}, scale = 1, problems = [], backgrounds = '/home/claude/cetus/shots' }) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] },
    hasTouch: touch,
    isMobile: touch,
    deviceScaleFactor: scale,
  });
  const page = await context.newPage();
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(m.text().slice(0, 600)));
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
