// The service worker without a browser: fresh pages, playing offline, a server in trouble, and a new version beside an old one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import vm from 'node:vm';

const HOME = 'https://whale.test/game/';
const source = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8').replace('__FILES__', '["./", "icons/192.png"]');
const settle = () => new Promise((go) => setImmediate(go));
const full = (address) => new URL(address.url ?? address, HOME).href;
const bare = (address) => full(address).split('?')[0];
const isSame = (a, b, { ignoreSearch = false } = {}) => (ignoreSearch ? bare(a) === bare(b) : full(a) === full(b));

let stores; // what the browser keeps: name -> address -> text
let net; // address -> answer, or null without a connection
let asked; // what went over the net

const caches = {
  async open(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const held = stores.get(name);
    return {
      async match(request, how) {
        const key = [...held.keys()].find((one) => isSame(one, request, how));
        return key && new Response(held.get(key));
      },
      keys: async (request, how) => [...held.keys()].filter((one) => isSame(one, request, how)).map((url) => ({ url })),
      delete: async (request) => held.delete(full(request)),
      put: async (request, answer) => void held.set(full(request), await answer.text()),
      /** all of them or none, as a browser does it */
      addAll: async (list) => {
        const answers = await Promise.all(list.map(fetch));
        if (answers.some(({ ok }) => !ok)) throw new TypeError('one of them is an error');
        for (const [i, answer] of answers.entries()) held.set(full(list[i]), await answer.text());
      },
    };
  },
  keys: async () => [...stores.keys()],
  delete: async (name) => stores.delete(name),
};
async function fetch(request) {
  asked.push(full(request));
  if (!net) throw new TypeError('no connection');
  return net(full(request));
}
/** a version of the game takes over the page. mark: of the map of Io. Returns how it answers a request */
async function install(version, mark = 'a') {
  const handlers = {};
  const self = { addEventListener: (name, handler) => (handlers[name] = handler), skipWaiting() {}, clients: { async claim() {} } };
  const code = source.replace('__VERSION__', JSON.stringify(version)).replace('__MAPS__', JSON.stringify({ 'io.jpg': mark }));
  vm.runInNewContext(code, { self, caches, fetch, URL, Response, location: new URL(HOME) });
  for (const name of ['install', 'activate']) {
    let done;
    handlers[name]({ waitUntil: (work) => (done = work) });
    await done;
  }
  return async (address) => {
    let answer = null;
    handlers.fetch({ request: { url: full(address), method: 'GET' }, respondWith: (given) => (answer = given) });
    const text = await (await answer)?.text();
    await settle();
    return text;
  };
}
const page = (text) => (address) => new Response(address.includes('maps/') ? `map for ${text}` : text);

beforeEach(() => {
  stores = new Map([['somebody-else', new Map()]]);
  asked = [];
  net = page('first');
});

test('with a connection the page is always the newest, without one the last that was seen', async () => {
  const open = await install('one');
  net = page('second');
  assert.equal(await open('./'), 'second');
  net = null;
  assert.equal(await open('./'), 'second');
  assert.equal(await open('index.html?from=somewhere'), 'second', 'every address leads to the game');
});

test('an error of the server does not take the place of the game, but a redirect is followed', async () => {
  const open = await install('one');
  net = () => new Response('out of order', { status: 503 });
  assert.equal(await open('./'), 'first');
  assert.equal(await open('never-seen.txt'), 'out of order', 'what was never there is not made up');
  net = () => ({ ok: false, status: 0, type: 'opaqueredirect', text: async () => 'over there' });
  assert.equal(await open('./'), 'over there', 'or nobody would find a game that has moved');
});

test('the maps are fetched once and outlive a new version', async () => {
  const open = await install('one');
  assert.equal(await open('maps/io.jpg'), 'map for first');
  const before = asked.length;
  assert.equal(await open('maps/io.jpg'), 'map for first');
  assert.equal(asked.length, before);
  const next = await install('two');
  net = null;
  assert.equal(await next('maps/io.jpg'), 'map for first');
});

test('a map that has changed is fetched again, and takes the place of the old one', async () => {
  const open = await install('one');
  await open('maps/io.jpg');
  const next = await install('two', 'b');
  net = null;
  assert.equal(await next('maps/io.jpg'), 'map for first', 'without a connection the old one is better than none');
  net = page('second');
  assert.equal(await next('maps/io.jpg'), 'map for second');
  net = null;
  assert.equal(await next('maps/io.jpg'), 'map for second');
  assert.equal(stores.get('cetus-maps').size, 1, 'nobody needs both');
});

test('a new version that arrives while the server is in trouble does not take over, and the old one plays on', async () => {
  const open = await install('one');
  net = () => new Response('out of order', { status: 503 });
  await assert.rejects(install('two'));
  net = null;
  assert.equal(await open('./'), 'first');
});

test('a new version throws away the old page and nothing that belongs to others', async () => {
  await install('one');
  net = page('second');
  const open = await install('two');
  assert.deepEqual([...stores.keys()], ['somebody-else', 'cetus-two']);
  net = null;
  assert.equal(await open('./'), 'second');
});
