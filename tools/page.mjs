// Puts one page together from src/index.html, the styles and the bundled script. build.mjs makes the game with it, test/ui/page.mjs only its menus.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const BROWSERS = ['chrome109', 'firefox115', 'safari16.4']; // the oldest ones it has to run in
const fromRoot = (file) => path.join(import.meta.dirname, '..', file);

/** entry: the script to begin with. testing: readable, and with the handle for tests. head: what else belongs into the head of the page */
export async function makePage({ entry = 'src/play/main.js', testing = false, head = '' } = {}) {
  const bundle = (file, options) =>
    build({ entryPoints: [fromRoot(file)], bundle: true, write: false, minify: !testing, logLevel: 'warning', ...options });
  const script = await bundle(entry, {
    format: 'esm',
    target: ['es2022', ...BROWSERS],
    sourcemap: testing ? 'inline' : false,
    legalComments: 'inline',
    define: { __TEST__: String(testing) },
  });
  const style = await bundle('src/styles/all.css', { target: BROWSERS });
  return readFileSync(fromRoot('src/index.html'), 'utf8')
    .replace('<!--INSTALL-->', () => head)
    .replace('<!--STYLE-->', () => `<style>${style.outputFiles[0].text}</style>`)
    .replace('<!--SCRIPT-->', () => `<script type="module">${script.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
}
