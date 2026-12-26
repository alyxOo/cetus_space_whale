// The save file without a browser: out and back, what is let in, and how two states become one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { prefs } from '../src/core/store.js';
import { COMPANIONS, PHENOMENA, VISITORS } from '../src/data/phenomena.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { check, STAYS_HERE } from '../src/play/savefile/check.js';
import { LARGEST, pack, unpack } from '../src/play/savefile/format.js';
import { isFurther, merge, tally, weight } from '../src/play/savefile/merge.js';

const DAY = new Date('2026-12-24T15:00:00.000Z');
/** what a browser holds after a few evenings */
const evenings = () => ({
  logbook: {
    worlds: {
      diphda: { name: 'Diphda', voyage: 'cetus' },
      tauCeti: { name: 'Tau Ceti', voyage: 'cetus' },
      earth: { name: 'Earth', voyage: 'solar' },
      'e4711-doune': { name: 'Doune', voyage: 'endless' },
    },
    animals: { orca: 4, dolphin: 2, manta: 0 },
    phenomena: { m77: true, 'pulsar-4711': true, 'comet-4711': true },
  },
  calves: { humpback: { age: 0.3142, number: 1 }, orca: { age: 1, number: 2, waits: 120 } },
  last: { voyage: 'endless', seed: 4711, species: 'orca' },
  lessons: ['steer', 'call', 'sing'],
  prefs: { sound: false, calm: true },
  'voyage-cetus': { awake: ['diphda', 'tauCeti'], visited: ['diphda', 'tauCeti', 'mira'], krill: 1210, seconds: 900, finished: false },
  'voyage-solar': { awake: [], visited: ['earth', 'moon'], krill: 80, seconds: 240, finished: false },
  'voyage-endless-4711': { awake: ['e4711-doune'], visited: ['e4711-doune'], krill: 300, seconds: 400, finished: false },
});
const fileWith = (entries, more = {}) =>
  JSON.stringify({ format: 'cetus-space-whale-save', version: 1, date: DAY.toISOString(), entries, ...more });
const voyage = (awake, visited, seconds, krill, finished = false) => ({ awake, visited, krill, seconds, finished });

test('what goes into a file comes out of it again', () => {
  const text = pack(evenings(), DAY);
  assert.deepEqual(unpack(text), { entries: evenings(), date: '2026-12-24T15:00:00.000Z' });
  const { format, version, date } = JSON.parse(text);
  assert.deepEqual([format, version, date], ['cetus-space-whale-save', 1, '2026-12-24T15:00:00.000Z']);
});

test('a person can read the file: one thing on each line, lists in one piece', () => {
  const lines = pack(evenings(), DAY).split('\n');
  assert.ok(lines.includes('      "awake": ["diphda", "tauCeti"],'), lines.join('\n'));
  assert.ok(lines.includes('        "diphda": { "name": "Diphda", "voyage": "cetus" },'), lines.join('\n'));
});

test('a file that an editor has touched still loads', () => {
  assert.deepEqual(unpack('\uFEFF' + fileWith(evenings()).replaceAll(',', ' ,\r\n\t') + '\n\n').entries, evenings());
});

test('files that are no save of this game are told apart', () => {
  assert.equal(unpack(pack(evenings()).slice(0, 400)).problem, 'broken', 'a save that was cut off');
  assert.equal(unpack(fileWith('all of it')).problem, 'broken');
  assert.equal(unpack(fileWith(null)).problem, 'broken');
  assert.equal(unpack(fileWith([])).problem, 'broken');
  assert.equal(unpack(fileWith(evenings(), { version: '1' })).problem, 'broken');
  for (const other of ['', 'A letter to my grandmother', 'null', '7', '"cetus"', '[]', '{}', '{"format":"chess","version":1,"entries":{}}'])
    assert.equal(unpack(other).problem, 'foreign', other);
  assert.equal(unpack(fileWith(evenings(), { version: 2 })).problem, 'newer');
  assert.equal(unpack(' '.repeat(LARGEST) + fileWith(evenings())).problem, 'large');
  assert.equal(unpack('['.repeat(200000)).problem, 'foreign');
});

test('every world, landmark and animal of the game may come back', () => {
  const entries = { logbook: { worlds: {}, animals: {}, phenomena: {} } };
  const { worlds, animals, phenomena } = entries.logbook;
  for (const { id, bodies } of Object.values(VOYAGES)) {
    const ids = bodies.map((body) => body.id);
    entries['voyage-' + id] = voyage(ids, ids, 60, 1, true);
    for (const body of bodies) worlds[body.id] = { name: body.name, voyage: id };
    for (const thing of PHENOMENA[id]) phenomena[thing.id] = true;
  }
  for (const seed of [1, 7, 4711, 48213, 999999]) {
    const { bodies } = createEndless(seed);
    entries['voyage-endless-' + seed] = voyage(
      bodies.map((body) => body.id),
      bodies.map((body) => body.id),
      60,
      1,
    );
    for (const body of bodies) worlds[body.id] = { name: body.name, voyage: 'endless' };
    // as world/phenomena.js names them
    for (const { kind } of VISITORS) phenomena[`${kind}-${seed}`] = true;
    for (const { id } of COMPANIONS) phenomena[`${id}-${seed}`] = true;
  }
  for (const id of SPECIES_IDS) animals[id] = 5;
  const clean = check(entries);
  for (const key of Object.keys(entries)) assert.deepEqual(clean[key], entries[key], key);
});

test('every setting may come back, except those that belong to this device', () => {
  assert.ok('saveFile' in prefs && STAYS_HERE.includes('saveFile'), 'the switch for the save file itself is one of them');
  const travelling = Object.entries(prefs).filter(([key]) => !STAYS_HERE.includes(key));
  assert.deepEqual(
    check({ prefs }).prefs,
    Object.fromEntries(travelling),
    'a new setting has to be added to CHECKS or to STAYS_HERE in play/savefile/check.js',
  );
});

test('unknown things, wrong types and hostile keys stay outside', () => {
  const hostile = JSON.parse(`{
    "__proto__": { "polluted": 1 },
    "constructor": { "prototype": { "polluted": 1 } },
    "voyage-__proto__": { "awake": ["diphda"] },
    "voyage-endless-0": { "awake": [] },
    "voyage-endless-1234567": { "awake": [] },
    "voyage-endless-12x": { "awake": [] },
    "secrets": "all of them",
    "logbook": {
      "__proto__": { "polluted": 1 },
      "worlds": {
        "__proto__": { "name": "x", "voyage": "cetus" },
        "constructor": { "name": "x", "voyage": "cetus" },
        "nowhere": { "name": "Nowhere", "voyage": "cetus" },
        "e4711-<img src=x onerror=alert(1)>": { "name": "x", "voyage": "endless" },
        "diphda": { "name": "<img src=x onerror=alert(1)>", "voyage": "solar", "more": 1 },
        "e4711-doune": "<b>Doune</b>"
      },
      "animals": { "__proto__": 9, "constructor": 9, "unicorn": 9, "orca": "9", "dolphin": null, "manta": true, "narwhal": 1 },
      "phenomena": { "__proto__": true, "toString": true, "m77": "<b>yes</b>", "galaxy-0": true, "dragon-4711": true }
    },
    "last": { "voyage": "constructor", "seed": 1, "species": "orca" },
    "lessons": ["steer", "steer", "__proto__", "toString", 7, null, ["call"], "call"],
    "prefs": { "sound": "no", "invert": 1, "calm": true, "quality": "high", "saveFile": true, "colour": "red" },
    "voyage-cetus": { "awake": ["diphda", "diphda", "earth", "e4711-doune", 3, null, {}, "__proto__"], "visited": "all", "finished": "yes" },
    "voyage-solar": [1, 2, 3],
    "voyage-endless-4711": { "awake": ["e4711-doune", "e4712-doune", "diphda", "e4711-"], "visited": { "length": 3 } }
  }`);
  assert.deepEqual(check(hostile), {
    logbook: {
      worlds: { diphda: { name: 'Diphda', voyage: 'cetus' }, 'e4711-doune': { name: 'Doune', voyage: 'endless' } },
      animals: { narwhal: 1 },
      phenomena: { m77: true },
    },
    lessons: ['steer', 'call'],
    prefs: { calm: true },
    'voyage-cetus': voyage(['diphda'], [], 0, 0),
    'voyage-endless-4711': voyage(['e4711-doune'], [], 0, 0),
  });
  assert.equal({}.polluted, undefined);
  for (const part of ['logbook', 'last', 'lessons', 'prefs', 'voyage-cetus'])
    for (const nonsense of [null, 7, 'text', true, [], [[]], { worlds: 3, animals: [], phenomena: 'x' }])
      assert.doesNotThrow(() => merge(evenings(), check({ [part]: nonsense })), part + ' ' + JSON.stringify(nonsense));
});

test('a calf comes in only for an animal that looks after its young, and with an age that makes sense', () => {
  const good = Object.fromEntries(SPECIES_IDS.filter((id) => SPECIES[id].young).map((id, i) => [id, { age: i / 5, number: i + 1 }]));
  assert.equal(Object.keys(good).length, 6);
  assert.deepEqual(check({ calves: { ...good, manta: { age: 0.5, number: 1 }, unicorn: { age: 0.5, number: 1 } } }), { calves: good });
  assert.deepEqual(
    check(JSON.parse('{ "calves": { "__proto__": { "age": 1, "number": 1 }, "orca": { "age": 0, "number": 3, "more": "<b>x</b>" } } }')),
    {
      calves: { orca: { age: 0, number: 3 } },
    },
  );
  const oldest = { age: 1, number: 1 };
  for (const nonsense of [
    { age: 1.01 },
    { age: -0.1 },
    { age: '0.5' },
    { age: null },
    { age: [0.5] },
    { number: 0 },
    { number: 1.5 },
    { number: 1e9 },
    { number: '1' },
    { number: undefined },
  ])
    assert.deepEqual(check({ calves: { orca: { ...oldest, ...nonsense } } }), { calves: {} }, JSON.stringify(nonsense));
  for (const nonsense of [null, 7, 'orca', [], [oldest]]) assert.deepEqual(check({ calves: { orca: nonsense } }), { calves: {} });
});

test('a list with one good word in it is no word', () => {
  assert.deepEqual(check({ last: { voyage: ['cetus'], seed: 1, species: 'orca' } }), {});
  assert.deepEqual(check({ prefs: { quality: 'low', sound: [true] } }), { prefs: {} });
  assert.deepEqual(check({ last: { voyage: 'solar', seed: [7], species: ['orca'] } }), {
    last: { voyage: 'solar', seed: 1, species: 'humpback' },
  });
  assert.deepEqual(check({ lessons: [['steer']], 'voyage-cetus': voyage([['diphda']], [['mira']], [5], [5]) }), {
    lessons: [],
    'voyage-cetus': voyage([], [], 0, 0),
  });
});

test('numbers that make no sense do not get in', () => {
  const wild = (number) =>
    JSON.parse(
      `{ "logbook": { "worlds": {}, "animals": { "orca": ${number} }, "phenomena": {} },
         "last": { "voyage": "endless", "seed": ${number}, "species": "humpback" },
         "voyage-cetus": { "awake": [], "visited": [], "krill": ${number}, "seconds": ${number}, "finished": false } }`,
    );
  for (const number of ['1e308', '1e999', '-1e999', '-5', '1e15', '"12"', 'null', '[3]', '{}']) {
    const clean = check(wild(number));
    assert.deepEqual(clean['voyage-cetus'], voyage([], [], 0, 0), number);
    assert.deepEqual(clean.logbook.animals, {}, number);
    assert.equal(clean.last, undefined, number);
  }
  const clean = check(wild('12.4'));
  assert.deepEqual([clean['voyage-cetus'].krill, clean['voyage-cetus'].seconds, clean.logbook.animals.orca], [12, 12, 12]);
  assert.equal(clean.last, undefined, 'there is no sky number 12.4');
});

test('a list cannot be longer than a sky has worlds', () => {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const many = [...letters].flatMap((a) => [...letters].map((b) => `e4711-ab${a}${b}`));
  assert.ok(check({ 'voyage-endless-4711': voyage(many, many, 1, 1) })['voyage-endless-4711'].awake.length < 100);
});

test('both sides keep every world, place, animal and friend', () => {
  const phone = {
    logbook: { worlds: { mira: { name: 'Mira', voyage: 'cetus' } }, animals: { orca: 1, dolphin: 3 }, phenomena: { comet: true } },
    lessons: ['steer', 'roll'],
    'voyage-cetus': voyage(['mira'], ['mira', 'menkar'], 5000, 9000),
    'voyage-endless-7': voyage([], ['e7-luna'], 30, 5),
  };
  const both = merge(phone, evenings());
  assert.deepEqual(Object.keys(both.logbook.worlds).sort(), ['diphda', 'e4711-doune', 'earth', 'mira', 'tauCeti']);
  assert.deepEqual(both.logbook.animals, { orca: 4, dolphin: 3, manta: 0 });
  assert.deepEqual(Object.keys(both.logbook.phenomena).sort(), ['comet', 'comet-4711', 'm77', 'pulsar-4711']);
  assert.deepEqual([...both.lessons].sort(), ['call', 'roll', 'sing', 'steer']);
  assert.deepEqual([...both['voyage-cetus'].awake].sort(), ['diphda', 'mira', 'tauCeti']);
  assert.deepEqual([...both['voyage-cetus'].visited].sort(), ['diphda', 'menkar', 'mira', 'tauCeti']);
  assert.deepEqual(both['voyage-solar'], evenings()['voyage-solar']);
  assert.deepEqual(both['voyage-endless-7'], phone['voyage-endless-7']);
  assert.deepEqual(merge(both, evenings()), both, 'loading the same file twice changes nothing');
});

test('places that have answered a blue whale are in the file, two devices put theirs together, and nothing else gets in', () => {
  const heard = (list) => ({ 'voyage-cetus': { ...voyage([], [], 1, 1), heard: list } });
  const here = check(heard(['mira', 'comet', 'mira', 'earth', 'nowhere', 7, '__proto__']));
  assert.deepEqual(here['voyage-cetus'].heard, ['mira', 'comet'], 'worlds of another voyage are none of this one');
  const both = merge(here, check(heard(['menkar'])));
  assert.deepEqual([...both['voyage-cetus'].heard].sort(), ['comet', 'menkar', 'mira']);
  assert.deepEqual(merge(here, evenings())['voyage-cetus'].heard, ['mira', 'comet'], 'the other one is older than all of that');
  assert.ok(!('heard' in check(evenings())['voyage-cetus']), 'and whoever has heard nothing saves nothing');
  assert.ok(
    check({ 'voyage-endless-4711': { ...voyage([], [], 1, 1), heard: ['e4711-doune', 'e4712-doune'] } })['voyage-endless-4711'].heard
      .length === 1,
  );
});

test('the next calf comes as soon as the sooner of two saves says, and nonsense about it is dropped', () => {
  const grown = (waits) => ({ calves: { orca: { age: 1, number: 2, ...(waits !== undefined && { waits }) } } });
  for (const [a, b, best] of [
    [200, 40, 40],
    [40, 200, 40],
    [undefined, 40, 40],
    [40, undefined, 40],
  ])
    assert.equal(merge(grown(a), grown(b)).calves.orca.waits, best, `${a} and ${b}`);
  for (const nonsense of [-1, 1e9, 'soon', null, NaN]) assert.deepEqual(check(grown(nonsense)), grown(), String(nonsense));
});

test('of two calves the one that has come further stays: the later one, or the older one', () => {
  const phone = { calves: { humpback: { age: 0.9, number: 1 }, orca: { age: 0.1, number: 3 }, dolphin: { age: 0, number: 1 } } };
  const both = { humpback: { age: 0.9, number: 1 }, orca: { age: 0.1, number: 3 }, dolphin: { age: 0, number: 1 } };
  assert.deepEqual(merge(phone, evenings()).calves, both);
  assert.deepEqual(merge(evenings(), phone).calves, both);
  assert.deepEqual(merge({}, evenings()).calves, evenings().calves);
  const equal = { age: 0.3142, number: 1 };
  assert.deepEqual(merge({ calves: { humpback: equal } }, evenings()).calves.humpback, equal);
});

test('time, krill and the finale of a voyage come from the side that is further', () => {
  const rest = ({ krill, seconds, finished }) => [krill, seconds, finished];
  const far = { 'voyage-cetus': voyage(['diphda', 'mira'], ['diphda', 'mira'], 600, 700) };
  const slow = { 'voyage-cetus': voyage(['menkar'], ['menkar'], 9000, 9000) };
  assert.deepEqual(rest(merge(far, slow)['voyage-cetus']), [700, 600, false]);
  assert.deepEqual(rest(merge(slow, far)['voyage-cetus']), [700, 600, false]);
  const seen = { 'voyage-cetus': voyage(['menkar'], ['menkar'], 20, 10, true) };
  assert.deepEqual(rest(merge(far, seen)['voyage-cetus']), [10, 20, true]);
  const longer = { 'voyage-cetus': voyage(['diphda', 'menkar'], ['diphda', 'menkar'], 601, 3) };
  assert.deepEqual(rest(merge(far, longer)['voyage-cetus']), [3, 601, false]);
});

test('whoever starts a voyage over gives it up on every device, but a file picked by hand brings it back', () => {
  const old = { 'voyage-cetus': voyage(['mira', 'menkar'], ['mira'], 4000, 900, true) };
  const anew = { 'voyage-cetus': { ...voyage(['diphda'], ['diphda'], 60, 5), again: 1 } };
  assert.deepEqual(merge(anew, old), anew);
  assert.deepEqual(merge(old, anew), anew);
  assert.deepEqual(merge(old, anew, true), anew, 'also by hand, because it is the later one');
  assert.equal(weight('voyage-cetus', old['voyage-cetus'], anew['voyage-cetus']), 0, 'nobody misses what was given up');
  assert.equal(
    weight('voyage-cetus', { ...voyage([], [], 0, 0), again: 1 }, old['voyage-cetus']),
    1,
    'but the other device has to hear of it',
  );
  assert.equal(weight('voyage-cetus', anew['voyage-cetus'], old['voyage-cetus']), 2);
  const back = merge(anew, old, true)['voyage-cetus'];
  assert.deepEqual(back, { ...voyage(['diphda', 'mira', 'menkar'], ['diphda', 'mira'], 4000, 900, true), again: 2 });
  assert.deepEqual(merge(anew, { 'voyage-cetus': back })['voyage-cetus'], back, 'and then it stays on every device');
});

test('a world that has heard a part of a song stays half awake, as far as the better of both sides', () => {
  const here = { 'voyage-cetus': { ...voyage([], [], 10, 0), half: { mira: 0.3, menkar: 0.9 } } };
  const there = { 'voyage-cetus': { ...voyage(['menkar'], [], 5, 0), half: { mira: 0.6, diphda: 0.1 } } };
  for (const both of [merge(here, there), merge(there, here)]) assert.deepEqual(both['voyage-cetus'].half, { mira: 0.6, diphda: 0.1 });
  const slot = 'voyage-cetus';
  const odd = { mira: 0.5, menkar: 1, diphda: 0, tauCeti: '0.5', earth: 0.5, nowhere: 0.5, xiCeti: -1, ['__proto__']: 0.5 };
  assert.deepEqual(check({ [slot]: { ...voyage([], [], 1, 1), half: odd } })[slot].half, { mira: 0.5 });
  assert.equal('half' in check({ [slot]: { ...voyage(['mira'], [], 1, 1), half: { mira: 0.5 } } })[slot], false, 'it is awake already');
  for (const again of [-1, 'x', 1e9, null]) assert.equal('again' in check({ [slot]: { ...voyage([], [], 1, 1), again } })[slot], false);
});

test('further means: finale, worlds, time, krill, in this order', () => {
  const order = [
    undefined,
    voyage([], [], 5, 0),
    voyage([], [], 6, 0),
    voyage([], [], 6, 1),
    voyage([], ['mira'], 1, 0),
    voyage(['mira'], ['mira'], 1, 0),
    voyage([], [], 1, 0, true),
  ];
  for (let i = 0; i < order.length; i++)
    for (let j = 0; j < order.length; j++) assert.equal(isFurther(order[i], order[j]), i > j, `${i} against ${j}`);
});

test('settings come from the file only where the browser has none, and never switch the save file on', () => {
  const file = unpack(fileWith({ prefs: { sound: false, invert: true, calm: true, saveFile: true } })).entries;
  assert.deepEqual(merge({ prefs: { sound: true, saveFile: false } }, file).prefs, {
    sound: true,
    invert: true,
    calm: true,
    saveFile: false,
  });
  assert.deepEqual(merge({}, file).prefs, { sound: false, invert: true, calm: true });
});

test('the title goes on with the voyage that has more to show', () => {
  const fresh = { last: { voyage: 'cetus', seed: 1, species: 'humpback' }, 'voyage-cetus': voyage([], [], 40, 12) };
  assert.deepEqual(merge(fresh, evenings()).last, { voyage: 'endless', seed: 4711, species: 'orca' });
  assert.deepEqual(merge(evenings(), fresh).last, { voyage: 'endless', seed: 4711, species: 'orca' });
  const twin = { last: { voyage: 'endless', seed: 4711, species: 'dolphin' }, 'voyage-endless-4711': evenings()['voyage-endless-4711'] };
  assert.equal(merge(twin, evenings()).last.species, 'dolphin', 'if they are equal the browser keeps its own');
  assert.deepEqual(merge({}, evenings()).last, evenings().last);
});

test('merging leaves both sides as they were', () => {
  const [here, there] = [evenings(), evenings()];
  there['voyage-cetus'].awake.push('mira');
  there.logbook.animals.manta = 3;
  const before = structuredClone([here, there]);
  merge(here, there);
  assert.deepEqual([here, there], before);
});

test('a calf that has grown by a quarter would be missed, and so would the next one', () => {
  const now = (age, number = 1) => ({ humpback: { age, number } });
  for (const [after, before, weighs] of [
    [now(0.2), undefined, 0],
    [now(0.25), undefined, 1],
    [now(0.49), now(0.26), 0],
    [now(0.51), now(0.49), 1],
    [now(1), now(0.99), 1],
    [now(0, 2), now(1), 0],
    [now(0, 2), now(0.9), 1],
    [now(0.3), now(0.9), 0],
    [{ ...now(0.3), orca: { age: 0, number: 2 } }, now(0.3), 1],
  ])
    assert.equal(weight('calves', after, before), weighs, JSON.stringify([after, before]));
});

test('waking a world, winning a friend and finishing weigh more than a find, and time weighs nothing', () => {
  const before = evenings();
  const now = evenings();
  now['voyage-cetus'].krill = 5000;
  now['voyage-cetus'].seconds = 5000;
  now['voyage-cetus'].visited.push('menkar');
  assert.equal(weight('voyage-cetus', now['voyage-cetus'], before['voyage-cetus']), 0);
  now['voyage-cetus'].awake.push('menkar');
  assert.equal(weight('voyage-cetus', now['voyage-cetus'], before['voyage-cetus']), 2);
  assert.equal(weight('voyage-solar', { ...before['voyage-solar'], finished: true }, before['voyage-solar']), 2);
  assert.equal(weight('voyage-solar', before['voyage-solar'], { ...before['voyage-solar'], finished: true }), 0);
  assert.equal(weight('voyage-cetus', voyage([], [], 3, 0), null), 0);
  assert.equal(weight('voyage-cetus', voyage(['mira'], [], 3, 0), null), 2);

  const book = (change) => {
    const { logbook } = evenings();
    change(logbook);
    return weight('logbook', logbook, before.logbook);
  };
  assert.equal(
    book(() => {}),
    0,
  );
  assert.equal(
    book((b) => (b.animals.orca = 5)),
    0,
  );
  assert.equal(
    book((b) => (b.animals.narwhal = 0)),
    1,
  );
  assert.equal(
    book((b) => (b.phenomena.comet = true)),
    1,
  );
  assert.equal(
    book((b) => (b.worlds.mira = { name: 'Mira', voyage: 'cetus' })),
    1,
  );
  assert.equal(
    book((b) => (b.animals.dolphin = 3)),
    2,
  );
  assert.equal(weight('logbook', { worlds: {}, animals: { orca: 1 }, phenomena: {} }, null), 1);
  assert.equal(weight('prefs', { sound: false }, null), 0);
  assert.equal(weight('lessons', ['steer'], null), 0);
  assert.equal(weight('voyage-cetus', null, before['voyage-cetus']), 0, 'starting over is nothing to keep');
});

test('the sentence after loading counts worlds that are awake, worlds of the Sun and friends', () => {
  assert.deepEqual(tally(evenings()), { awake: 3, visited: 2, friends: 1 });
  assert.deepEqual(tally({}), { awake: 0, visited: 0, friends: 0 });
  assert.equal(tally({ logbook: { worlds: {}, animals: { humpback: 9, orca: 3, manta: 2 }, phenomena: {} } }).friends, 1);
});

test('hundreds of endless skies still fit into one file', () => {
  const entries = { logbook: { worlds: {}, animals: {}, phenomena: {} } };
  for (let seed = 100001; seed <= 100500; seed++) {
    const ids = Array.from({ length: 16 }, (_, i) => `e${seed}-quatheora${String.fromCharCode(97 + i)}`);
    entries['voyage-endless-' + seed] = voyage(ids, ids, 3600, 9999, true);
    for (const id of ids) entries.logbook.worlds[id] = { name: 'Quatheora' + id.at(-1), voyage: 'endless' };
    for (const kind of ['galaxy', 'lens', 'pulsar', 'supernova', 'comet', 'meteors']) entries.logbook.phenomena[`${kind}-${seed}`] = true;
  }
  // no deepEqual here: if it fails, the list of differences would fill the memory
  assert.ok(isDeepStrictEqual(unpack(pack(entries)).entries, entries));
});
