// Watches over the shape of the code, so that it stays easy to change: layers, no circles, nothing left over, every file says what it is for.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { parse } from 'espree';

const root = path.resolve(import.meta.dirname, '..');
/** a file may only use what stands in its own layer or in one before it */
const LAYERS = ['core', 'data', 'render', 'world', 'life', 'audio', 'play'];
const LAYER_OF = { 'config.js': 'data' }; // files that stand directly in src/
const WIDEST = 170; // characters in a line

const listFiles = (folder) =>
  fs
    .readdirSync(path.join(root, folder), { recursive: true })
    .flatMap((file) => (/\.m?js$/.test(file) ? [path.posix.join(folder, file)] : []));
const sources = listFiles('src').filter((file) => file !== 'src/sw.js');
const codeOf = new Map(
  [...sources, ...listFiles('test'), ...listFiles('lab')].map((file) => [file, fs.readFileSync(path.join(root, file), 'utf8')]),
);

const programOf = (file) => parse(codeOf.get(file), { ecmaVersion: 'latest', sourceType: 'module' });
/** every node of a program that has a type */
function* nodesOf(node) {
  yield node;
  for (const value of Object.values(node))
    for (const child of Array.isArray(value) ? value : [value]) if (typeof child?.type === 'string') yield* nodesOf(child);
}
const nameOf = (specifier) => ({ ImportNamespaceSpecifier: '*', ImportDefaultSpecifier: 'default' })[specifier.type];
/** what a file takes from others, [{ file, names }], and what it gives away */
function readModule(file) {
  const uses = [];
  const gives = [];
  for (const node of nodesOf(programOf(file))) {
    if (node.source?.value?.startsWith?.('.')) {
      const names = node.specifiers?.map((s) => nameOf(s) ?? (s.imported ?? s.local).name) ?? ['*'];
      uses.push({ file: path.posix.join(path.posix.dirname(file), node.source.value), names });
    }
    if (node.type !== 'ExportNamedDeclaration') continue;
    const { declaration } = node;
    const patterns = declaration?.declarations?.map((d) => d.id) ?? [declaration?.id];
    for (const id of patterns.flatMap((p) => p?.properties?.map((o) => o.value) ?? [p])) if (id) gives.push(id.name);
    gives.push(...node.specifiers.map((s) => s.exported.name));
  }
  return { uses, gives };
}
const modules = new Map([...codeOf.keys()].map((file) => [file, readModule(file)]));
const layerOf = (file) => LAYERS.indexOf(LAYER_OF[file.slice(4)] ?? file.split('/')[1]);

test('every module only uses layers below it, and nothing from outside of src', () => {
  const isBelow = (use, file) => sources.includes(use) && layerOf(use) <= layerOf(file);
  const wrong = sources.flatMap((file) =>
    modules.get(file).uses.flatMap((use) => (isBelow(use.file, file) ? [] : [`${file} uses ${use.file}`])),
  );
  assert.deepEqual(wrong, []);
  assert.deepEqual(
    sources.filter((file) => layerOf(file) < 0),
    [],
    'a file outside of the known layers',
  );
});

test('no module needs itself in the end', () => {
  const done = new Set();
  const walk = (file, way) => {
    assert.ok(!way.includes(file), [...way, file].join(' -> '));
    if (done.has(file)) return;
    for (const use of modules.get(file)?.uses ?? []) walk(use.file, [...way, file]);
    done.add(file);
  };
  for (const file of sources) walk(file, []);
});

test('nothing is exported that nobody uses', () => {
  const used = new Set(
    [...modules.values()].flatMap(({ uses }) => uses.flatMap(({ file, names }) => names.map((name) => `${file} ${name}`))),
  );
  const left = sources.flatMap((file) =>
    used.has(`${file} *`)
      ? []
      : modules
          .get(file)
          .gives.filter((name) => !used.has(`${file} ${name}`))
          .map((name) => `${file} ${name}`),
  );
  assert.deepEqual(left, []);
});

test('what depends on how strong the machine is, is asked for when it is needed', () => {
  // the quality can be changed in the menu, so byTier() must not run while a file is loaded
  const isFunction = (node) => /Function/.test(node.type);
  function* atOnce(node) {
    yield node;
    for (const value of Object.values(node))
      for (const child of Array.isArray(value) ? value : [value])
        if (typeof child?.type === 'string' && !isFunction(child)) yield* atOnce(child);
  }
  const early = sources.filter((file) =>
    [...atOnce(programOf(file))].some((node) => node.type === 'CallExpression' && node.callee.name === 'byTier'),
  );
  assert.deepEqual(early, []);
  assert.ok(sources.filter((file) => /byTier\(/.test(codeOf.get(file))).length > 9, 'it has another name now');
});

test('every module says in its first line what it is for', () => {
  const silent = sources.filter((file) => !/^(\/\/ .{20}|\/\*\*?[\s*]+.{20})/.test(codeOf.get(file)));
  assert.deepEqual(silent, []);
});

test('no line is so long that nobody can read it, in shaders as well', () => {
  const styles = fs.readdirSync(path.join(root, 'src/styles')).filter((name) => name !== 'fonts.css');
  const files = [...sources, ...styles.map((name) => `src/styles/${name}`)].filter((file) => !file.startsWith('src/data/texts/'));
  const long = files.flatMap((file) =>
    fs
      .readFileSync(path.join(root, file), 'utf8')
      .split('\n')
      .flatMap((line, i) => (line.length > WIDEST ? [`${file}:${i + 1}, ${line.length} characters`] : [])),
  );
  assert.deepEqual(long, [], `at most ${WIDEST}. In a shader write one statement a line, as in src/world/growth/skins.js`);
});

test('what the documents name exists', () => {
  // names of files and folders stand between back quotes. A name without its folder is enough
  const known = ['.', 'src', 'test', 'lab', 'apps', 'docs', 'research', 'tools', 'maps', 'icons'].flatMap((folder) =>
    fs
      .readdirSync(path.join(root, folder), { recursive: folder !== '.', withFileTypes: true })
      .filter((entry) => !entry.parentPath.includes('node_modules'))
      .map((entry) => {
        const name = path.posix.join(path.relative(root, entry.parentPath).replaceAll('\\', '/'), entry.name);
        return entry.isDirectory() ? `/${name}/` : `/${name}`;
      }),
  );
  known.push('/shots/', '/apps/web/'); // made while you work, so a fresh copy does not have them
  const isName = (text) => /^[\w.-]+(\/[\w.-]+)*(\.(m?js|cjs|json|html|css|md|java)|\/)$/.test(text);
  const lost = ['README.md', 'ARCHITECTURE.md', 'docs/releasing.md'].flatMap((file) =>
    [
      ...fs
        .readFileSync(path.join(root, file), 'utf8')
        .replace(/```.*?```/gs, '')
        .matchAll(/`([^`]+)`/g),
    ]
      .flatMap(([, text]) => text.split(/[\s,()]+/))
      .filter((text) => isName(text) && !known.some((name) => name.endsWith('/' + text)))
      .map((text) => `${file}: ${text}`),
  );
  assert.deepEqual(lost, []);
});
