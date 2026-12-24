// Runs one small scene from lab/ in Chrome and saves the pictures it takes. usage: node test/lab.mjs lab/name.js [width height] [key=value ...]
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/npm-tools/node_modules/')('playwright');

// several people may be working at once on a small machine: only two scenes run at the same time, the others wait here
const slot = await (async () => {
  for (;;) {
    for (const k of [1, 2]) {
      const dir = '/tmp/lab-slot-' + k;
      try {
        if (Date.now() - fs.statSync(dir).mtimeMs > 330000) fs.rmdirSync(dir);
      } catch {
        /* free */
      }
      try {
        fs.mkdirSync(dir);
        return dir;
      } catch {
        /* taken */
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
})();
process.on('exit', () => fs.rmSync(slot, { recursive: true, force: true }));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));

const root = path.resolve(import.meta.dirname, '..');
const [entry, ...rest] = process.argv.slice(2);
const numbers = rest.filter((a) => /^\d+$/.test(a)).map(Number);
const options = Object.fromEntries(rest.filter((a) => a.includes('=')).map((a) => a.split('=')));
const [width = 800, height = 450] = numbers;
const name = path.basename(entry, '.js');
const bundle = await build({
  entryPoints: [path.resolve(root, entry)],
  bundle: true,
  write: false,
  format: 'esm',
  target: 'es2022',
  sourcemap: 'inline',
  logLevel: 'warning',
});
const page = `<!DOCTYPE html><html><body style="margin:0;background:#000"><canvas id="view" style="width:100vw;height:100vh;display:block"></canvas><script type="module">${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script></body></html>`;
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({ viewport: { width, height } });
const tab = await context.newPage();
const problems = [];
tab.on('console', (m) =>
  m.type() === 'log'
    ? console.log(m.text())
    : /GPU stall|ReadPixels/.test(m.text()) || problems.push(m.type() + ': ' + m.text().slice(0, 2500)),
);
tab.on('pageerror', (e) => problems.push('PAGE ERROR ' + e.stack.slice(0, 1500)));
let finish;
const finished = new Promise((r) => (finish = r));
await tab.exposeFunction('saveShot', (shot, data) =>
  fs.writeFileSync(path.join(root, 'shots', `${name}-${shot}.jpg`), Buffer.from(data.split(',')[1], 'base64')),
);
await tab.exposeFunction('saveFile', (file, base64) => fs.writeFileSync(path.join(root, 'shots', file), Buffer.from(base64, 'base64')));
await tab.exposeFunction('labDone', () => finish());
await tab.addInitScript((o) => (window.labOptions = o), options);
await tab.route('**/*', (route) => {
  const url = new URL(route.request().url());
  if (url.host !== 'lab.test') return route.abort();
  if (url.pathname === '/') return route.fulfill({ body: page, contentType: 'text/html; charset=utf-8' });
  const file = path.join(root, url.pathname);
  return fs.existsSync(file) ? route.fulfill({ body: fs.readFileSync(file) }) : route.fulfill({ status: 404, body: '' });
});
const limit = setTimeout(() => (problems.push('lab: took longer than 280 s'), finish()), 280000);
await tab.goto('http://lab.test/');
await Promise.race([finished, new Promise((r) => setInterval(() => problems.some((p) => p.startsWith('PAGE ERROR')) && r(), 500))]);
clearTimeout(limit);
console.log(problems.join('\n') || 'console clean');
await browser.close();
process.exit(0);
