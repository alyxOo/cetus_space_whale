// Every word on screen: complete, spelled one way, and without the signs that ARCHITECTURE.md rules out.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { COMPANIONS, PHENOMENA, VISITORS } from '../src/data/phenomena.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { GROUNDS } from '../src/data/voyages/endless/grounds.js';
import { VOYAGES } from '../src/data/voyages.js';

/** [where it stands, the text] of everything in there. What is put together from pieces is a function and has to be read with some pieces */
function* linesOf(thing, path) {
  if (typeof thing === 'string') yield [path, thing];
  else if (thing && typeof thing === 'object') for (const [key, value] of Object.entries(thing)) yield* linesOf(value, `${path}.${key}`);
}
const landmarks = [...Object.values(PHENOMENA).flat(), ...VISITORS, ...COMPANIONS];
const worlds = Object.values(VOYAGES).flatMap((voyage) => voyage.bodies);
const all = [
  ...linesOf(texts, 'texts'),
  ...worlds.flatMap(({ id, name, line, facts }) => [...linesOf({ name, line, facts }, id)]),
  ...landmarks.flatMap(({ id, name, todo, facts }) => [...linesOf({ name, todo, facts }, id ?? name)]),
  ...linesOf(GROUNDS, 'grounds').filter(([path]) => path.includes('.lines.')),
].filter(([, text]) => !text.startsWith('https://'));

test('No text on screen uses a semicolon or a long dash', () => {
  for (const [path, text] of all) assert.doesNotMatch(text, /[;–—]/, path);
});

test('Everything is spelled the British way, as the names in the code are', () => {
  // a licence keeps the name that its authors gave it
  const american =
    /\b((kilo|centi|milli)?meters?|cent(er|ered)|(col|flav|harb|neighb|fav)or\w*|gray|travel(ed|ing|er)|catalog|light years?)\b/i;
  for (const [path, text] of all) assert.doesNotMatch(text, american, path);
});

test('Sentences end with a full stop and nothing is doubled', () => {
  for (const { id, facts = [], line } of worlds) for (const text of [...facts, line]) assert.match(text, /[^ .]\.$/, `${id}: ${text}`);
  for (const { id, name, facts } of landmarks) for (const text of facts) assert.match(text, /[^ .]\.$/, `${id ?? name}: ${text}`);
  for (const [path, text] of all) assert.doesNotMatch(text, / {2}|\b(\w+) \1\b/, path);
});

test('Something true is said about every real place and every animal', () => {
  for (const { id, kind, facts = [] } of worlds) {
    const isInvented = kind === 'moon' && VOYAGES.cetus.bodies.some((body) => body.id === id);
    assert.equal(facts.length > 0, !isInvented, id);
  }
  for (const { id, name, facts, todo } of landmarks) assert.ok(facts.length > 1 && todo, id ?? name);
  for (const species of SPECIES_IDS) assert.ok(texts.species[species].facts.length > 2, species);
});

test('The page only asks for texts that exist', () => {
  const page = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  const asked = [...page.matchAll(/data-(?:text|label)="([^"]+)"/g)].map(([, path]) => path);
  assert.ok(asked.length > 50, 'the page names its texts in another way now');
  for (const path of asked) {
    const text = path.split('.').reduce((at, key) => at?.[key], texts);
    assert.equal(typeof (text?.keys ?? text), 'string', path); // some are different on every device
  }
});
