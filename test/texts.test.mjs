// Every word on screen: complete, spelled one way, and without the signs that ARCHITECTURE.md rules out.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { tokenize } from 'espree';
import { COMPANIONS, PHENOMENA, VISITORS } from '../src/data/phenomena.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { GROUNDS } from '../src/data/voyages/endless/grounds.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { homesIn } from '../src/life/homes.js';
import { watchFriendships } from '../src/play/rules/friendships.js';
import { SURFACES } from '../src/world/surfaces.js';

/** [where it stands, the text] of every text in there */
function* linesOf(thing, path) {
  if (typeof thing === 'string') yield [path, thing];
  else if (thing && typeof thing === 'object') for (const [key, value] of Object.entries(thing)) yield* linesOf(value, `${path}.${key}`);
}
/** The same for the code of a file. News, lessons and much else only come together in functions, so their pieces are read where they are written */
function piecesOf(name) {
  const code = readFileSync(new URL('../src/data/texts/' + name, import.meta.url), 'utf8');
  const words = tokenize(code, { ecmaVersion: 'latest', sourceType: 'module', loc: true }).filter(({ type }) =>
    /String|Template/.test(type),
  );
  return words.map(({ value, loc }) => [`${name}, line ${loc.start.line}`, value.replace(/^['"`}]|(['"`]|\$\{)$/g, '')]);
}
const pieces = readdirSync(new URL('../src/data/texts/', import.meta.url)).flatMap(piecesOf);
const landmarks = [
  ...Object.values(PHENOMENA).flat(),
  ...VISITORS,
  ...COMPANIONS,
  ...[1, 2, 3].flatMap((seed) => createEndless(seed).clouds),
];
const worlds = Object.values(VOYAGES).flatMap((voyage) => voyage.bodies);
const all = [
  ...linesOf(texts, 'texts'),
  ...pieces,
  ...worlds.flatMap(({ id, name, line, facts }) => [...linesOf({ name, line, facts }, id)]),
  ...landmarks.flatMap(({ id, name, todo, facts }) => [...linesOf({ name, todo, facts }, id ?? name)]),
  ...linesOf(GROUNDS, 'grounds').filter(([path]) => path.includes('.lines.')),
].filter(([, text]) => !text.startsWith('https://'));

test('No text on screen uses a semicolon or a long dash', () => {
  assert.ok(pieces.length > [...linesOf(texts, '')].length, 'the texts stand in other files now');
  for (const [path, text] of all) assert.doesNotMatch(text, /[;–—]/, path);
});

test('Everything is spelled the British way, as the names in the code are', () => {
  // a licence keeps the name that its authors gave it
  const american =
    /\b((kilo|centi|milli)?meters?|cent(er|ered)|(col|flav|harb|neighb|fav)or\w*|gray|travel(ed|ing|er)|catalog|light years?)\b/i;
  for (const [path, text] of all) assert.doesNotMatch(text, american, path);
});

test('Large numbers have a comma, as the distances on the display have, and years have none', () => {
  for (const [path, text] of all) assert.doesNotMatch(text, /\b\d{5,}\b|\b\d{4} (kilometres|degrees|light-years|fathoms)\b/, path);
});

test('Sentences end with a full stop and nothing is doubled', () => {
  for (const { id, facts = [], line } of worlds) for (const text of [...facts, line]) assert.match(text, /[^ .]\.$/, `${id}: ${text}`);
  for (const { id, name, facts } of landmarks) for (const text of facts) assert.match(text, /[^ .]\.$/, `${id ?? name}: ${text}`);
  for (const [path, text] of all) assert.doesNotMatch(text, / {2}|\b(\w+) \1\b/, path);
});

test('Sentences that are put together from parts are right for one and for many, and for names with an article', () => {
  const { news, food, finale } = texts;
  const goals = [
    ...worlds.map(({ name }) => ({ kind: 'world', name })),
    ...landmarks.map(({ name }) => ({ kind: 'sight', name })),
    ...Object.values(food).map((name) => ({ kind: 'food', name })),
    ...Object.values(SPECIES).map(({ name }) => ({ kind: 'animal', name })),
  ];
  for (const goal of goals)
    for (const line of [news.onTheWay(goal), news.marked(goal)]) {
      assert.doesNotMatch(line, /[a-z] (The|An?) /, line);
      assert.doesNotMatch(line, /(lights|curtains|sardines) is /, line);
    }
  assert.equal(news.onTheWay({ kind: 'world', name: 'The Sun' }), 'On the way to the Sun');
  assert.equal(news.onTheWay({ kind: 'world', name: 'Theta Ceti' }), 'On the way to Theta Ceti');

  // a whale shark comes alone, orcas do not
  const said = [];
  const heard = {};
  watchFriendships({
    life: { on: (event, listener) => (heard[event] = listener) },
    hud: /** @type {any} */ ({ say: (text) => said.push(text) }),
    audio: {},
  });
  for (const group of [
    { species: 'whaleshark', members: [1] },
    { species: 'orca', members: [1, 2, 3] },
  ])
    for (const event of ['join', 'leave']) heard[event]({ group });
  assert.deepEqual(said, [
    'The whale shark is swimming with you',
    'The whale shark is off on its own way',
    'Orcas are swimming with you',
    'Orcas are off on their own way',
  ]);
  const { krill, worlds: many, friends } = finale.stats;
  assert.deepEqual([krill(1), many(1), friends(1)], ['bite taken', 'world', 'species that trusts you']);
  assert.deepEqual([krill(0), many(2), friends(2)], ['bites taken', 'worlds', 'species that trust you']);
});

test('Whoever is said to live in water has some at home, in every sky', () => {
  const hasWater = ({ surface, deep = SURFACES[surface].deep }) => deep > 0 && SURFACES[surface].stuff !== 'gas';
  const skies = Array.from({ length: 200 }, (_, seed) => createEndless(seed + 1));
  for (const { id, homes, bodies } of [VOYAGES.cetus, VOYAGES.solar, ...skies])
    for (const [species, home] of Object.entries(homesIn(homes, bodies))) {
      const says = texts.species[species].home;
      const world = bodies.find((body) => body.id === home); // nomads have no home, and sperm whales live in a galaxy
      if (!world || !/\b(waters?|seas?)\b/.test(says(''))) continue;
      assert.ok(hasWater(world), `${id}: ${says(world.name)}`);
    }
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
  assert.ok(asked.length > 35, 'the page names its texts in another way now');
  for (const path of asked) {
    const text = path.split('.').reduce((at, key) => at?.[key], texts);
    assert.equal(typeof (text?.keys ?? text), 'string', path); // some are different on every device
  }
});
