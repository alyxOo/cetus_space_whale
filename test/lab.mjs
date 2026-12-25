// Runs one small scene from lab/ in Chrome and saves the pictures it takes. usage: node test/lab.mjs lab/name.js [width height] [key=value ...]
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { isHarmless, launch } from './chrome.mjs';
import { claimSlot } from './slots.mjs';

await claimSlot(); // several scenes may run at once on a small machine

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
const browser = await launch({ real: true });
const context = await browser.newContext({ viewport: { width, height } });
const tab = await context.newPage();
const problems = [];
const expected = []; // words in problems that a scene makes on purpose
tab.on('console', (m) =>
  m.type() === 'log' ? console.log(m.text()) : isHarmless(m.text()) || problems.push(m.type() + ': ' + m.text().slice(0, 2500)),
);
tab.on('pageerror', (e) => problems.push('PAGE ERROR ' + e.stack.slice(0, 1500)));
let finish;
const finished = new Promise((r) => (finish = r));
await tab.exposeFunction('saveShot', (shot, data) =>
  fs.writeFileSync(path.join(root, 'shots', `${name}-${shot}.jpg`), Buffer.from(data.split(',')[1], 'base64')),
);
await tab.exposeFunction('saveFile', (file, base64) => fs.writeFileSync(path.join(root, 'shots', file), Buffer.from(base64, 'base64')));
await tab.exposeFunction('labExpects', (words) => void expected.push(words));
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
await tab.goto('http://lab.test/', { waitUntil: 'commit' }); // the page only counts as loaded when the scene has done its work, and that has a limit of its own
await Promise.race([finished, new Promise((r) => setInterval(() => problems.some((p) => p.startsWith('PAGE ERROR')) && r(), 500))]);
clearTimeout(limit);
const left = problems.filter((problem) => !expected.some((words) => problem.includes(words)));
console.log(left.join('\n') || 'console clean');
await browser.close();
process.exit(left.length ? 1 : 0);
