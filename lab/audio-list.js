// Everything that the world around you can sound like, each in the situation in which it is loudest while one plays. test/loudness.test.mjs measures all of it in
// Node, lab/audio-loudness.js with the sound card of a browser.
import { NEBULAE } from '../src/data/nebulae.js';
import { SPECIES } from '../src/data/species.js';

/**
 * What a sound may be: moment: heard once, lasts: it goes on as long as you are there, great: one of the few moments that may be as loud as anything gets, crowd:
 * several at once or right after each other
 * @typedef {'moment' | 'lasts' | 'great' | 'crowd'} Kind
 * @typedef {{ sounds: any, voices: any, music: any, engine: any }} Desk
 * @typedef {{ name: string, kind: Kind, seconds: number, steps: [number, (desk: Desk) => void][] }} Heard
 */
const FRAME = 1 / 30;
const { bluewhale, dolphin, humpback } = SPECIES;
const SIZES = { dolphin: dolphin.view, humpback: humpback.view, bluewhale: bluewhale.view };
const GROUNDS = ['sand', 'dust', 'ash', 'earth', 'salt', 'snow', 'leaves', 'ice', 'crystal', 'metal', 'water', 'gas', 'fire'];

/** asked for in every frame, as the game does it */
const held = (from, to, ask) =>
  Array.from({ length: Math.round((to - from) / FRAME) }, (_, i) => /** @type {any} */ ([from + i * FRAME, ask]));
/** again and again: so many times, one every so many seconds */
const row = (from, count, every, act) =>
  Array.from({ length: count }, (_, i) => /** @type {any} */ ([from + i * every, (desk) => act(desk, i)]));
/** what audio.js does all the time */
const ticks = (seconds) => held(0.02, seconds, ({ sounds, voices, engine }) => [sounds.tick(), voices.tick(), engine.tick(FRAME)]);

/** @type {Heard[]} */
export const LIST = [];
/** @param {Kind} kind @param {string} name @param {number} seconds @param {[number, (desk: Desk) => void][] | ((desk: Desk) => void)} what */
function add(kind, name, seconds, what) {
  const steps = /** @type {Heard['steps']} */ (Array.isArray(what) ? [...what, ...ticks(seconds)] : [[0.1, what]]);
  LIST.push({ kind, name, seconds, steps: steps.sort((a, b) => a[0] - b[0]) });
}

/* ---------- water ---------- */
for (const [who, size] of Object.entries(SIZES)) {
  add('great', `dive at full speed, ${who}`, 1.2, ({ sounds }) => sounds.plunge(1, size));
  add('great', `leap at full speed, ${who}`, 1.2, ({ sounds }) => sounds.breach(1, size));
}
add('moment', 'dive as usual', 1.2, ({ sounds }) => sounds.plunge(0.5, 1));
add('moment', 'leap as usual', 1.2, ({ sounds }) => sounds.breach(0.5, 1));
add('moment', 'an animal leaps beside you', 1.2, ({ sounds }) => sounds.splash(0.6, true, 0.5));
add('moment', 'into the clouds of a giant', 1.2, ({ sounds }) => sounds.splash(0.6, false));
add('great', 'a leap out of the clouds of a giant', 1.2, ({ sounds }) => sounds.splash(1, true));
add(
  'crowd',
  'twelve dolphins leap around you',
  2.2,
  row(0.1, 12, 0.12, ({ sounds }, i) => sounds.splash(0.5, i % 3 > 0, (i % 5) / 2 - 1)),
);
add(
  'crowd',
  'a dolphin that leaps again and again',
  4,
  row(0.1, 4, 1, ({ sounds }, i) => (i % 2 ? sounds.breach(1, SIZES.dolphin) : sounds.plunge(1, SIZES.dolphin))),
);
add(
  'lasts',
  'the deep of a sea',
  4,
  held(0.1, 4, ({ sounds }) => sounds.sea(1)),
);
add('moment', 'thunder', 2, ({ sounds }) => sounds.thunder(0.74));

/* ---------- grounds ---------- */
for (const stuff of GROUNDS) {
  add('moment', `the hardest landing on ${stuff}`, 1, ({ sounds }) => sounds.land(stuff, 1, 1));
  add(
    'lasts',
    `sliding fast over ${stuff}`,
    3,
    held(0.1, 3, ({ sounds }) => sounds.scrape(stuff, { strength: 1, pace: 2.5, size: 1 })),
  );
}
for (const who of ['dolphin', 'bluewhale']) {
  const size = SIZES[who];
  add('moment', `the hardest landing on crystal, ${who}`, 1, ({ sounds }) => sounds.land('crystal', 1, size));
  add(
    'lasts',
    `sliding fast over sand, ${who}`,
    3,
    held(0.1, 3, ({ sounds }) => sounds.scrape('sand', { strength: 1, pace: 2.5, size })),
  );
}
add(
  'lasts',
  'rolling about in sand',
  3.4,
  held(0.1, 3.4, ({ sounds }) => sounds.scrape('sand', { strength: 1, pace: 1, size: 1, rub: 1 })),
);
add('lasts', 'cracks that run ahead over the ice', 3.6, [
  ...held(0.1, 3.6, ({ sounds }) => sounds.scrape('ice', { strength: 1, pace: 2, size: 1 })),
  ...row(0.3, 6, 0.5, ({ sounds }, i) => sounds.crack(0.1 + 0.03 * i, 0)),
]);
add('lasts', 'crystals that ring below you', 3.6, [
  ...held(0.1, 3.6, ({ sounds }) => sounds.scrape('crystal', { strength: 1, pace: 2, size: 1 })),
  ...row(0.3, 6, 0.5, ({ sounds }) => sounds.land('crystal', 0.05, 1)),
]);
add('crowd', 'down on ash and on, rolling', 4, [
  [0.1, ({ sounds }) => sounds.land('ash', 1, 1)],
  ...held(0.1, 4, ({ sounds }) => sounds.scrape('ash', { strength: 1, pace: 2.5, size: 1, rub: 1 })),
]);

/* ---------- ice ---------- */
add('moment', 'ice that cracks', 1, ({ sounds }) => sounds.crack(1, 0));
for (const [who, size] of Object.entries(SIZES))
  add('great', `ice that breaks, ${who}`, 2, ({ sounds }) => [sounds.crack(1, 0), sounds.shatter(size)]);
add('crowd', 'through the ice into the sea', 2.5, [
  [0.1, ({ sounds }) => [sounds.crack(1, 0), sounds.shatter(1)]],
  [0.4, ({ sounds }) => sounds.plunge(1, 1)],
]);

/* ---------- geysers and volcanoes ---------- */
add('moment', 'the ground trembles', 2.6, ({ sounds }) => sounds.rumble(1, 0));
for (const kind of ['geyser', 'volcano'])
  add('great', `a ${kind} erupts right beside you`, 1.6, ({ sounds }) => sounds.eruption(kind, 1, 0));
for (const kind of ['sparks', 'whirl'])
  add('moment', `an eruption of ${kind} right beside you`, 2.2, ({ sounds }) => sounds.eruption(kind, 1, 0));
add('moment', 'a geyser carries you up', 2, ({ sounds }) => sounds.lift());
add('crowd', 'a volcano erupts below you and carries you up', 4.5, [
  ...held(0.1, 4.5, ({ sounds }) => sounds.near('volcano', 1, 0)),
  [0.3, ({ sounds }) => sounds.rumble(1, 0)],
  [2, ({ sounds }) => sounds.eruption('volcano', 1, 0)],
  [2.4, ({ sounds }) => sounds.lift()],
]);
add('crowd', 'a world wakes, and its geysers erupt one after the other', 6, [
  [0.1, ({ sounds }) => sounds.awake(1)],
  ...held(1.5, 6, ({ sounds }) => sounds.near('geyser', 0.8, 0)),
  ...row(1.5, 6, 0.7, ({ sounds }, i) => sounds.eruption('geyser', i === 3 ? 1 : 0.5, 0)),
]);

add('crowd', 'down on ash beside a volcano that erupts', 3.4, [
  ...held(0.1, 3.4, ({ sounds }) => sounds.near('volcano', 1, 0)),
  [1, ({ sounds }) => sounds.eruption('volcano', 1, 0)],
  [1.2, ({ sounds }) => sounds.land('ash', 1, 1)],
  ...held(1.2, 3.4, ({ sounds }) => sounds.scrape('ash', { strength: 1, pace: 2.5, size: 1, rub: 1 })),
]);
add('crowd', 'through the ice beside a geyser that erupts, while a school leaps', 3.4, [
  ...held(0.1, 3.4, ({ sounds }) => sounds.near('geyser', 1, 0)),
  ...held(0.3, 1.2, ({ sounds }) => sounds.scrape('ice', { strength: 1, pace: 2.5, size: 1 })),
  [1, ({ sounds }) => sounds.eruption('geyser', 1, 0)],
  [1.2, ({ sounds }) => [sounds.crack(1, 0), sounds.shatter(1)]],
  [1.5, ({ sounds }) => sounds.plunge(1, 1)],
  ...row(1.2, 6, 0.15, ({ sounds }) => sounds.splash(0.37, true, 0.3)),
]);

/* ---------- stars ---------- */
add('great', 'a loop of fire snaps and throws you out into space', 2.4, ({ sounds }) => sounds.flare(1, 0));
add('crowd', 'right through a loop of fire, low over the ground of a star', 4, [
  ...held(0.1, 1.4, ({ sounds }) => [sounds.near('star', 1, 0), sounds.near('loop', 1, 0)]),
  ...held(0.1, 1, ({ sounds }) => sounds.scrape('fire', { strength: 1, pace: 2.5, size: 1 })),
  [1, ({ sounds }) => sounds.flare(1, 0)],
  ...held(1, 4, ({ sounds }) => sounds.speed(9000)),
]);
/** what a star answers whoever begins to sing to it, and sings on */
const HUMS_BACK = [
  { from: 0.1, count: 3 },
  { from: 1.2, count: 1 },
  { from: 2.3, count: 1 },
  { from: 3.4, count: 1 },
  { from: 4.5, count: 1 },
];
add('crowd', 'a star hums back, and you sing on and on', 7, [
  ...held(0.1, 7, ({ sounds }) => sounds.near('star', 1, 0)),
  ...HUMS_BACK.map(
    ({ from, count }) =>
      /** @type {any} */ ([
        from,
        ({ sounds }) =>
          sounds.chimes(
            Array.from({ length: count }, (_, i) => ({
              ...{ rings: 'star', wait: 0.35 + 1.7 * i, size: 1 - 0.14 * i, distance: 30, pan: 0, strength: 0.82 ** i },
            })),
          ),
      ]),
  ),
]);

/* ---------- places ---------- */
const HUMMING = ['blackhole', 'wind', 'ice', 'star', 'loop', 'geyser', 'volcano', 'whirl', 'sparks', 'pulsar', ...Object.keys(NEBULAE)];
for (const place of HUMMING)
  add(
    'lasts',
    `right at a place that hums: ${place}`,
    place === 'ice' ? 9 : 4,
    held(0.1, place === 'ice' ? 9 : 4, ({ sounds }) => sounds.near(place, 1, 0)),
  );
add('moment', 'the flash of a pulsar', 0.8, ({ sounds }) => sounds.pulsar(1));
add('moment', 'the tail of a comet', 2.4, ({ sounds }) => sounds.comet(-0.8));
add('moment', 'a gate', 1.2, ({ sounds }) => sounds.gate(1));
add('moment', 'the sixth gate in a row, or a wormhole', 1.2, ({ sounds }) => sounds.gate(6));

/* ---------- what grows ---------- */
for (const rings of ['glass', 'wood', 'bowl', 'crystal', 'metal'])
  add('crowd', `everything around you answers: ${rings}`, 3.4, ({ sounds }) =>
    sounds.chimes(
      Array.from({ length: 14 }, (_, i) => ({
        rings,
        wait: 0.1 + 0.17 * i,
        size: ((i * 5) % 14) / 14,
        distance: 10 + 12 * i,
        pan: 0,
        strength: 1,
      })),
    ),
  );

/* ---------- your own body ---------- */
for (const who of ['bluewhale', 'humpback', 'dolphin'])
  add('moment', `your breath, ${who}`, 1.6, ({ sounds }) => sounds.blow(who, { strength: 1 }));
add('moment', 'the breath of a whale beside you', 1.6, ({ sounds }) => sounds.blow('bluewhale', { distance: 12, pan: 0.4, strength: 0.8 }));
for (const who of ['bluewhale', 'humpback']) add('moment', `a gulp, ${who}`, 1.6, ({ sounds }) => sounds.gulp(who));
add('moment', 'water through the baleen', 2.4, ({ sounds }) => sounds.strain('humpback'));
add(
  'crowd',
  'jaws that snap again and again',
  2,
  row(0.1, 4, 0.42, ({ sounds }) => sounds.snap('orca')),
);
add('moment', 'prey that disappears', 0.8, ({ sounds }) => sounds.suck());
add(
  'lasts',
  'water through an open mouth',
  1.8,
  held(0.1, 1.8, ({ sounds }) => sounds.filterRush(1)),
);
add(
  'lasts',
  'the wind of your speed',
  1.8,
  held(0.1, 1.8, ({ sounds }) => sounds.speed(9000)),
);
add('moment', 'a roll', 1.8, ({ sounds }) => sounds.roll());
add('moment', 'a rock that you hit', 0.8, ({ sounds }) => sounds.bump());

/* ---------- good news ---------- */
add('great', 'a world wakes', 1.8, ({ sounds }) => sounds.awake(0));
add('moment', 'a new friend', 2.6, ({ sounds }) => sounds.friend());
add('moment', 'a discovery', 2.4, ({ sounds }) => sounds.discover());
add('moment', 'a place far out answers a blue whale', 3.4, ({ sounds }) => sounds.farAnswer(0.6));

/* ---------- those who swim with you and help ---------- */
add(
  'crowd',
  'orcas strike a swarm beside you',
  6,
  row(0.1, 3, 2.6, ({ sounds }) => sounds.splash(0.55, false, 0)),
);
