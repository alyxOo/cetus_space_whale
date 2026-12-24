// The maps of all voyages: nothing touches, nothing is out of reach, and the first world stands free in front of you
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { EDGE } from '../src/config.js';
import { PHENOMENA } from '../src/data/phenomena.js';
import { SPECIES } from '../src/data/species.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { createSolar } from '../src/data/voyages/solar.js';
import { SURFACES } from '../src/world/surfaces.js';

const endless = Array.from({ length: 150 }, (_, i) => createEndless(i * 37 + 1));
// the planets never stand still, so the solar system has to work on every day. One look every five weeks for a hundred years
const solar = Array.from({ length: 1040 }, (_, i) => {
  const date = new Date(Date.UTC(1977, 8, 5) + i * 35.17 * 86400000);
  return Object.assign(createSolar(date), { day: date.toISOString().slice(0, 10) });
});
const all = [...Object.values(VOYAGES), ...endless, ...solar];
const title = (voyage) => `${voyage.name} (${voyage.seed ?? voyage.day ?? voyage.id})`;
const edgeOf = (voyage) => voyage.edge ?? EDGE;
/** how far a world reaches, with its rings */
const reach = (body) => body.radius * Math.max(1, body.ring?.outer ?? 1);

test('worlds keep their distance', () => {
  for (const voyage of all)
    for (const [i, a] of voyage.bodies.entries())
      for (const b of voyage.bodies.slice(i + 1)) {
        const free = a.at.distanceTo(b.at) - reach(a) - reach(b);
        assert.ok(free > Math.min(a.radius, b.radius), `${title(voyage)}: ${a.name} and ${b.name} are ${Math.round(free)} apart`);
      }
});

test('everything lies inside the current at the edge', () => {
  for (const voyage of all) {
    for (const { name, at, radius } of voyage.bodies)
      assert.ok(at.length() + radius * 2 < edgeOf(voyage), `${title(voyage)}: ${name} at ${Math.round(at.length())}`);
    for (const { name, position } of PHENOMENA[voyage.id] ?? [])
      if (position) assert.ok(position.length() < edgeOf(voyage), `${title(voyage)}: ${name}`);
  }
});

test('a voyage begins in the open, before a world of its story', () => {
  for (const voyage of all) {
    const { position, lookAt } = voyage.start;
    const near = voyage.bodies
      .map((body) => ({ body, free: position.distanceTo(body.at) - reach(body) }))
      .sort((a, b) => a.free - b.free)[0];
    assert.ok(near.free > near.body.radius * 0.5, `${title(voyage)}: starts ${Math.round(near.free)} from ${near.body.name}`);
    const ahead = voyage.bodies.find((body) => body.at.distanceTo(lookAt) < body.radius * 1.5);
    assert.ok(ahead, `${title(voyage)}: looks at nothing`);
    assert.ok(position.distanceTo(ahead.at) < ahead.radius * 12, `${title(voyage)}: ${ahead.name} is too far away to be seen`);
  }
});

test('ids are unique, and every animal has a home that exists', () => {
  for (const voyage of all) {
    const ids = voyage.bodies.map((body) => body.id);
    assert.equal(new Set(ids).size, ids.length, title(voyage));
    const places = new Set([...ids, ...(PHENOMENA[voyage.id] ?? []).map((entry) => entry.id)]);
    for (const species of Object.keys(SPECIES)) {
      const homes = [voyage.homes[species] ?? []].flat();
      for (const home of homes) assert.ok(places.has(home), `${title(voyage)}: ${species} lives at ${home}`);
    }
    for (const id of voyage.main) assert.ok(places.has(id), `${title(voyage)}: ${id}`);
  }
});

test('every world is made of a ground that exists, and its photographs are there', () => {
  const photographs = fs.readdirSync(new URL('../maps', import.meta.url));
  for (const voyage of all)
    for (const { id, kind, surface, fallback, ink, map, extraMap, nightMap } of voyage.bodies) {
      const grounds = kind === 'star' ? [] : [surface, fallback?.surface ?? surface];
      for (const ground of grounds) assert.ok(SURFACES[ground], `${title(voyage)}: ${id} is made of ${ground}`);
      for (const name of [map, extraMap, nightMap]) assert.ok(!name || photographs.includes(`${name}.jpg`), `${id}: maps/${name}.jpg`);
      assert.equal(ink.length, kind === 'star' ? 4 : 6, `${title(voyage)}: the colours of ${id}`);
    }
});

test('a number leads to the same sky for ever, because logbooks and save files know its worlds by name', () => {
  const namesIn = (seed) =>
    createEndless(seed)
      .bodies.map((body) => body.name)
      .join(' ');
  assert.equal(
    namesIn(1),
    'Orath Ulos Ulea Zathera Saruus Thoriora Pedaora Ishmuon Sarieia Favaos Ishkaos Venaim Orloon Samoyx Lunael Thomoim',
  );
  assert.equal(namesIn(4711), 'Doune Fael Baos Eiliim Nyloath Zaos Nynais Badayx Tholoune Miis Nyath Zariath Eiriel Thoseos');
});
