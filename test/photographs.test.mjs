// The real planets when their photographs are missing: what they are made of instead, and that they are fetched again next time. And how the large ones get to the
// graphics card without a stop in the picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './bodies.mjs';
import { VOYAGES } from '../src/data/voyages.js';

const { createPhotographs, fetchLooks } = await import('../src/world/bodies/photographs.js');
const { renderer } = await import('../src/render/stage.js');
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
/** a planet gets its large photographs. each(count): called after every strip */
function enlarge(id, width, each = (count) => {}) {
  Object.assign(card, { got: [], each: () => each(card.got.length) });
  globalThis.createImageBitmap = /** @type {any} */ (
    async (source, x, y, w, h, size) => (source.close ? bitmap(size?.resizeWidth ?? w, size?.resizeHeight ?? h) : bitmap(width, width / 2))
  );
  const small = [{}, {}, {}];
  const spec = real.find((world) => world.id === id);
  const photographs = createPhotographs(spec, /** @type {any} */ (small));
  return { photographs, small, isOver: photographs.enlarge() };
}

test('a large photograph gets to the graphics card in strips, each of its rows once, and its small copies are made when it is whole', async () => {
  net.isThere = true;
  for (const [id, count, width] of /** @type {[string, number, number][]} */ ([
    ['earth', 3, 4096],
    ['moon', 1, 1638],
  ])) {
    const { photographs, isOver } = enlarge(id, width);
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
  const { photographs, small, isOver } = enlarge('earth', 4096, (count) => {
    if (count !== 9) return;
    card.bound.addEventListener('dispose', () => gone++);
    photographs.shrink();
  });
  await isOver;
  assert.equal(card.got.length, 9);
  assert.equal(gone, 1, 'and the card forgets what it has got');
  assert.ok(photographs.uniforms.uMap.value === small[0] && !photographs.large);
  assert.equal(open.size, 0);
});
