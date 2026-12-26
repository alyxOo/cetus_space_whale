// The real planets when their photographs are missing: what they are made of instead, and that they are fetched again next time. And how the large ones get to the
// graphics card without a stop in the picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './bodies.mjs';
import { VOYAGES } from '../src/data/voyages.js';

const { createPhotographs, fetchLooks } = await import('../src/world/bodies/photographs.js');
const { device, renderer } = await import('../src/render/stage.js');
const { SURFACES } = await import('../src/world/surfaces.js');

const net = { isThere: false, asked: [] };
globalThis.fetch = async (path) => {
  net.asked.push(path);
  if (!net.isThere) throw new TypeError('Failed to fetch');
  return { ok: true, blob: async () => ({}) };
};
globalThis.createImageBitmap = async () => ({ width: 2, height: 1, close() {} });
const real = VOYAGES.solar.bodies.filter(({ map }) => map);

test('without its photograph a planet has the ground that stands in for it, and the knobs of that ground, not its own', async (t) => {
  t.mock.method(console, 'warn', () => {});
  net.isThere = false;
  assert.ok(real.length > 10);
  for (const world of real) {
    const { spec, maps } = await fetchLooks(world);
    assert.equal(maps, null);
    assert.equal(spec.surface, world.fallback.surface, world.id);
    assert.ok(SURFACES[spec.surface] && !SURFACES[spec.surface].map, world.id);
    // the knobs of a photographed ground mean something else: with those of the Moon its craters lie in one dark sea from pole to pole
    assert.deepEqual(spec.mix, world.fallback.mix, world.id);
  }
});

test('when the net is back the photographs are fetched once more, and then never again', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const [world] = real;
  net.isThere = false;
  assert.equal((await fetchLooks(world)).maps, null);
  net.isThere = true;
  assert.ok((await fetchLooks(world)).maps, 'it is not asked for again');
  const { length } = net.asked;
  assert.ok((await fetchLooks(world)).maps);
  assert.equal(net.asked.length, length);
});

/** a picture in the memory of a browser, as large as the file really is. open: those that nobody has closed yet */
const open = new Set();
function bitmap(width, height) {
  const one = { width, height, close: () => open.delete(one) };
  open.add(one);
  return one;
}
/** what the graphics card gets: { texture, y, width, height }, or { texture, isWhole } when it makes the small copies */
const card = { got: [], bound: null, each: () => {} };
const gl = {
  texSubImage2D(target, level, x, y, format, type, { width, height }) {
    card.got.push({ texture: card.bound, y, width, height });
    card.each();
  },
  generateMipmap: () => card.got.push({ texture: card.bound, isWhole: true }),
  pixelStorei() {},
  getParameter: () => assert.fail('whoever asks the card has to wait until it is through with everything'),
};
Object.assign(renderer, {
  getContext: () => gl,
  initTexture() {},
  properties: { get: (texture) => ({ __webglTexture: texture }) },
  state: { bindTexture: (type, texture) => (card.bound = texture), unbindTexture: () => (card.bound = null) },
});
/** what was drawn before it went to the card: { from, high, rows } */
const drawn = [];
globalThis.OffscreenCanvas = /** @type {any} */ (
  class {
    constructor(width, height) {
      Object.assign(this, { width, height });
    }
    getContext() {
      return {
        drawImage(picture, x, from, wide, high, toX, toY, width, rows) {
          assert.ok(!x && !toX && !toY && wide === picture.width && width === this.width && rows <= this.height);
          drawn.push({ from, high, rows });
        },
        getImageData: (x, y, width, height) => ({ width, height }),
        ...{ width: this.width, height: this.height },
      };
    }
  }
);
/** a planet gets its large photographs. each(count): called after every strip. browser: which one it is. file: how wide the photograph is there */
function enlarge(id, width, { each = (count) => {}, browser = 'Chrome', file = width } = {}) {
  Object.assign(card, { got: [], each: () => each(card.got.length) });
  drawn.length = 0;
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent: browser } });
  globalThis.createImageBitmap = /** @type {any} */ (async (source, x, y, w, h) => (source.close ? bitmap(w, h) : bitmap(file, file / 2)));
  const small = [{}, {}, {}];
  const spec = real.find((world) => world.id === id);
  const photographs = createPhotographs(spec, /** @type {any} */ (small));
  return { photographs, small, isOver: photographs.enlarge() };
}

test('a large photograph gets to the graphics card in strips, each of its rows once, and its small copies are made when it is whole', async () => {
  net.isThere = true;
  for (const [id, count, width, browser] of /** @type {[string, number, number, string][]} */ ([
    ['earth', 3, 4096, 'Chrome'],
    ['earth', 3, 4096, 'Firefox'],
    ['moon', 1, 1638, 'Chrome'],
    ['moon', 1, 1638, 'Firefox'],
  ])) {
    const { photographs, isOver } = enlarge(id, width, { browser });
    await isOver;
    const all = new Set(card.got.map(({ texture }) => texture));
    assert.equal(all.size, count, id);
    for (const texture of all) {
      const mine = card.got.filter((one) => one.texture === texture);
      assert.ok(mine.pop().isWhole, id);
      let next = 0;
      for (const { y, width: wide, height, isWhole } of mine) {
        assert.ok(!isWhole && y === next && wide === width, `${id}, ${next}`);
        assert.ok(wide * height * 4 <= 2 ** 19, `${id}: half a megabyte at once is enough`);
        next += height;
      }
      assert.equal(next, width / 2, id);
      assert.deepEqual([texture.image.width, texture.image.height], [width, width / 2], id);
    }
    assert.ok(photographs.large);
    assert.ok(all.has(photographs.uniforms.uMap.value));
    assert.equal(open.size, 0, 'nothing of it is left in memory');
  }
});

test('whoever swims away meanwhile does not get the rest of it', async () => {
  let gone = 0;
  const each = (count) => {
    if (count !== 9) return;
    card.bound.addEventListener('dispose', () => gone++);
    photographs.shrink();
  };
  const { photographs, small, isOver } = enlarge('earth', 4096, { each });
  await isOver;
  assert.equal(card.got.length, 9);
  assert.equal(gone, 1, 'and the card forgets what it has got');
  assert.ok(photographs.uniforms.uMap.value === small[0] && !photographs.large);
  assert.equal(open.size, 0);
});

test('where the graphics are simple it gets there half as large, and no browser has to know how to make a strip smaller', async () => {
  device.tier = 'low';
  try {
    for (const browser of ['Chrome', 'Firefox', 'Safari']) {
      const { isOver } = enlarge('earth', 2048, { browser, file: 4096 });
      await isOver;
      assert.ok(card.got.every(({ isWhole, width }) => isWhole || width === 2048));
      assert.equal(drawn.length, 3 * 32, browser);
      drawn.forEach(({ from, high, rows }, i) => assert.deepEqual([from, high, rows], [(i % 32) * 64, 64, 32]));
      assert.equal(open.size, 0);
    }
  } finally {
    device.tier = 'mid';
  }
});
