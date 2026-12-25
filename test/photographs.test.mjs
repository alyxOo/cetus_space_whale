// The real planets when their photographs are missing: what they are made of instead, and that they are fetched again next time.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import './bodies.mjs';
import { VOYAGES } from '../src/data/voyages.js';

const { fetchLooks } = await import('../src/world/bodies/photographs.js');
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
