// Where you can travel: the constellation of the whale, our own solar system, and endless invented skies.
//
// A world: { id, name, at, radius, kind, surface (recipe in world/surfaces.js), seed, ink (its six colours), mix (knobs of the recipe),
//   air: { colour, height, thick } or null, clouds: { colour, cover, kind, height } or null, ring: { profile, seed, inner, outer, ink },
//   for photographed worlds also map, extraMap, nightMap, photo: [contrast, colour], show: [latitude, longitude] that starts in the sun, known: mountains, fallback,
//   tilt and lean (degrees), line (one playful sentence), facts (true ones), main, sleeps }
// Numbers are those of the map, scale.js makes them large.
// Everything in `facts` is real astronomy. What a world looks like in Cetus and in the endless skies is invented, and `line` says so with a wink.
import { cos, linear, PI, sin, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { STARS, place } from './constellation.js';
import { GROWTH, SPREAD } from './scale.js';

/** beside a world, for its moons */
const off = (p, x, y, z) => v3(x, y, z).multiplyScalar(GROWTH).add(p);
/** somewhere on the way from a to b */
const between = (a, b, k, x = 0, y = 0, z = 0) =>
  v3()
    .copy(a)
    .lerp(b, k)
    .add(v3(x, y, z).multiplyScalar(SPREAD));
/** a world in its real size */
const grown = (world) => ({ ...world, radius: world.radius * GROWTH });
const cloud = (position, radius, stretch, light, shade, kind = 0) => ({
  position,
  radius: radius * GROWTH,
  stretch: v3(1 / stretch[0], 1 / stretch[1], 1 / stretch[2]),
  light: linear(light),
  shade: linear(shade),
  kind,
});

/* ==================== Cetus, the whale ==================== */
const S = Object.fromEntries(Object.entries(STARS).map(([id, star]) => [id, star.at]));
const toSun = v3(-0.843, 0, -0.537).normalize();
const OUTRUN_SUN = {
  style: 'sliced',
  position: v3(toSun.x * cos(0.31), sin(0.31), toSun.z * cos(0.31)).multiplyScalar(130000 * SPREAD),
  radius: 32000 * SPREAD,
  light: v3(3.4, 1.52, 1.58),
  ink: ['#ff2c7e', '#ff7240', '#ffba52'],
};

/** how fast far things sink into the sky */
const HAZE = 0.0000105 / SPREAD;

const CETUS_WORLDS = [
  {
    id: 'diphda',
    name: 'Diphda',
    at: S.diphda,
    radius: 1350,
    main: true,
    surface: 'ocean',
    seed: 1,
    ink: ['#1f7a80', '#050c40', '#b4305a', '#a97052', '#6d5363', '#e4e3ee'],
    air: { colour: '#7fd8ff' },
    line: 'Warm seas under pink woods. The whales say the water tastes of rain.',
    facts: [
      'Diphda is the brightest star in Cetus, an orange giant about 96 light-years away.',
      'It shines about 140 times as brightly as the Sun.',
      'Its name comes from Arabic and means the second frog.',
    ],
  },
  {
    id: 'tauCeti',
    name: 'Tau Ceti',
    at: S.tauCeti,
    radius: 1200,
    main: true,
    surface: 'city',
    seed: 2,
    ink: ['#14151d', '#3c3d4e', '#ffa952', '#ff598c', '#5acaff', '#ffcd93'],
    air: { colour: '#ff9a70', height: 0.012, thick: 0.45 },
    clouds: { colour: '#c8a0a8', cover: 0.12 },
    line: 'One city from pole to pole, and every window is waiting for a song.',
    facts: [
      'Tau Ceti is the nearest single star that is much like our Sun, 11.9 light-years away.',
      'There is over ten times as much dust around it as around the Sun.',
      'In 1960 Project Ozma listened here for radio signals, the first search of its kind.',
    ],
  },
  {
    id: 'batenKaitos',
    name: 'Baten Kaitos',
    at: S.batenKaitos,
    radius: 1650,
    kind: 'giant',
    main: true,
    surface: 'storms',
    seed: 3,
    ink: ['#04205a', '#175a9c', '#3fb0c4', '#cfeaf2', '#e0608c', '#e8ecf8'],
    air: { colour: '#58c8ff', height: 0.013 },
    line: 'Storms inside storms. Dive with the wind and it carries you.',
    facts: ['Baten Kaitos is Arabic for the belly of the whale.', 'The star is an orange giant about 235 light-years away.'],
  },
  {
    id: 'mira',
    name: 'Mira',
    at: S.mira,
    radius: 2600,
    kind: 'star',
    main: true,
    ink: ['#5a0c18', '#ff5a24', '#ffc870', '#ffe0a8'],
    glow: '#ff7a4a',
    seed: 3,
    pulse: 33,
    line: 'The Wonderful. It breathes in and out, slowly, like something asleep.',
    facts: [
      'Mira is a red giant that swells and shrinks once in about 332 days.',
      'At its brightest you can see it with the naked eye, at its faintest you need a telescope.',
      'It drags a tail of gas behind it that is 13 light-years long.',
      'David Fabricius noticed it in 1596.',
    ],
  },
  {
    id: 'kaffaljidhma',
    name: 'Kaffaljidhma',
    at: S.kaffaljidhma,
    radius: 1000,
    main: true,
    surface: 'ice',
    seed: 6,
    mix: [1.1, 0.22, 1.35, 1],
    ink: ['#5a6a9c', '#c8d4ee', '#a03a68', '#ff3a9c', '#30c8ff', '#6079ad'],
    air: { colour: '#c8b8ff', height: 0.01, thick: 0.35 },
    line: 'A frozen shell with a warm sea below. Light seeps through the cracks.',
    facts: [
      'Kaffaljidhma is really three stars that circle each other, about 80 light-years away.',
      'Its name comes from an old Arabic picture of a hand in the sky.',
    ],
  },
  {
    id: 'menkar',
    name: 'Menkar',
    at: S.menkar,
    radius: 2900,
    kind: 'giant',
    main: true,
    surface: 'bands',
    seed: 4,
    mix: [0.009, 1, 0.15, 1],
    ink: ['#5c2a68', '#c8506a', '#e8925a', '#f4d2b0', '#e85a3c', '#f8c4a0'],
    air: { colour: '#ffb0a0', height: 0.012 },
    tilt: 24,
    lean: 14,
    ring: { profile: 'own', seed: 5, inner: 1.38, outer: 2.4, ink: ['#b8607c', '#f8caa0', '#a896dc'] },
    line: 'A giant with a storm that never ends and a road of ice around it.',
    facts: [
      'Menkar is a red giant about 250 light-years away.',
      'Its name comes from the Arabic word for nostril: it sits in the nose of the whale.',
    ],
  },
  {
    id: 'etaCeti',
    name: 'Eta Ceti',
    at: S.etaCeti,
    radius: 1150,
    surface: 'lava',
    seed: 7,
    ink: ['#1c181d', '#3a2f36', '#6a5560', '#ff3a08', '#ff8a1c', '#ffd860'],
    air: { colour: '#ff8a5a', height: 0.012, thick: 0.6 },
    line: 'Black rock and rivers of fire. Good for warming your belly.',
    facts: ['Eta Ceti is an orange giant about 124 light-years away.', 'Two planets heavier than Jupiter are known to circle it.'],
  },
  {
    id: 'thetaCeti',
    name: 'Theta Ceti',
    at: S.thetaCeti,
    radius: 1250,
    surface: 'forest',
    seed: 12,
    ink: ['#1c6a80', '#06183a', '#8a1c4c', '#d8507c', '#7a6272', '#50ffd0'],
    air: { colour: '#ff9ac8', thick: 0.8 },
    clouds: { cover: 0.2, kind: 1, colour: '#f0d8e4' },
    line: 'Woods without end. At night they glow, and the rivers glow back.',
    facts: [
      'Theta Ceti is an orange giant about 114 light-years away.',
      'It marks the body of the whale together with Eta, Zeta and Tau Ceti.',
    ],
  },
  {
    id: 'iotaCeti',
    name: 'Iota Ceti',
    at: S.iotaCeti,
    radius: 1100,
    surface: 'dunes',
    seed: 9,
    ink: ['#c8703a', '#e09a58', '#8a3426', '#c0663c', '#e0b890', '#40d0ff'],
    air: { colour: '#ffb888', height: 0.014, thick: 0.8 },
    clouds: { cover: 0.12, kind: 2, colour: '#f0c8a0' },
    line: 'Dunes like a sea that forgot to move, and canyons cut in steps.',
    facts: [
      'Iota Ceti is an orange giant about 270 light-years away.',
      'Its old name Deneb Kaitos Shemali means the northern tail of the whale.',
    ],
  },
  {
    id: 'deltaCeti',
    name: 'Delta Ceti',
    at: S.deltaCeti,
    radius: 900,
    surface: 'crystal',
    seed: 10,
    ink: ['#2c1c5c', '#5838a0', '#30b0c8', '#ff50c0', '#50e0ff', '#e8e8ff'],
    air: { colour: '#b090ff', height: 0.01, thick: 0.4 },
    line: 'A geode the size of a world. Sing, and it hums along.',
    facts: ['Delta Ceti is a hot blue star about 650 light-years away.', 'It pulses once in about four hours.'],
  },
  {
    id: 'xiCeti',
    name: 'Xi Ceti',
    at: S.xiCeti,
    radius: 1100,
    surface: 'reef',
    seed: 14,
    ink: ['#28c0b8', '#082a6c', '#8af0e0', '#2f8a5c', '#ff6a90', '#ffb070'],
    air: { colour: '#80e0ff' },
    clouds: { cover: 0.22, kind: 2 },
    line: 'Ten thousand islands, each around a lagoon of its own.',
    facts: ['Xi 2 Ceti is a blue-white star almost 200 light-years away.', 'It stands in the head of the whale.'],
  },
  {
    id: 'muCeti',
    name: 'Mu Ceti',
    at: S.muCeti,
    radius: 1000,
    surface: 'opal',
    seed: 15,
    ink: ['#0a0a14', '#1c1830', '#402a60', '#ff60a0', '#40d0ff', '#ffc060'],
    air: { colour: '#a0a0ff', height: 0.01, thick: 0.4 },
    line: 'Dark glass that is every colour at once, depending on where you swim.',
    facts: ['Mu Ceti is a white star about 84 light-years away.', 'The Moon passes in front of it from time to time.'],
  },
  {
    id: 'lambdaCeti',
    name: 'Lambda Ceti',
    at: S.lambdaCeti,
    radius: 900,
    surface: 'salt',
    seed: 16,
    ink: ['#ff3f80', '#1fc4b8', '#ffb52e', '#7a5cf0', '#d8c8d0', '#905448'],
    air: { colour: '#ffc8d8', height: 0.014, thick: 0.5 },
    clouds: { cover: 0.1, kind: 1 },
    line: 'Pools of brine in every colour. Someone must have spilled a sunset.',
    facts: [
      'Lambda Ceti is a blue giant several hundred light-years away.',
      'Many old star maps gave it the name Menkar, which now belongs to its bright neighbour.',
    ],
  },
  {
    id: 'nuCeti',
    name: 'Nu Ceti',
    at: S.nuCeti,
    radius: 1500,
    kind: 'giant',
    surface: 'ember',
    seed: 5,
    ink: ['#1c1016', '#4a2030', '#8a4038', '#c08070', '#ff4a10', '#ffd060'],
    air: { colour: '#ff7a40', height: 0.012, thick: 0.8 },
    line: 'So close to the fire that its night side glows.',
    facts: ['Nu Ceti is a yellow giant with a faint companion, about 340 light-years away.'],
  },
  {
    id: 'lhs1140b',
    name: 'LHS 1140 b',
    at: place(11.25, -15.27, 6200),
    radius: 1050,
    surface: 'eyeball',
    seed: 11,
    ink: ['#1f8a98', '#04123c', '#8098bc', '#d4e0ee', '#50a0b8', '#40e0ff'],
    air: { colour: '#80c0ff' },
    line: 'A round sea looks up at its sun and never blinks.',
    facts: [
      'LHS 1140 b circles a red dwarf about 49 light-years away.',
      'It may be a world of water and ice, with an open sea on the side that always faces its star.',
      'Its year lasts 25 days.',
    ],
  },
  {
    id: 'yzCeti',
    name: 'YZ Ceti b',
    at: place(18.13, -17.0, -2600),
    radius: 750,
    surface: 'lava',
    seed: 23,
    mix: [0.8, 0.9, 0.8, 1.6],
    ink: ['#24141c', '#4c2838', '#80485c', '#d81cff', '#ff4ad0', '#ffc0f8'],
    air: null,
    line: 'Small, hot and violet. It hums on the radio.',
    facts: [
      'YZ Ceti is a red dwarf only 12 light-years away, with at least three small planets.',
      'The innermost one takes two days for its year.',
      'Radio bursts from the star hint that this planet has a magnetic field.',
    ],
  },
  {
    id: 'uvCeti',
    name: 'UV Ceti',
    at: place(24.76, -17.95, -3000),
    radius: 700,
    kind: 'star',
    ink: ['#6a1010', '#ff4a30', '#ffa080', '#ffe0d0'],
    grain: 1.3,
    calm: 0.3,
    seed: 5,
    flares: 22,
    line: 'Quiet, quiet, quiet, and then all of a sudden not.',
    facts: [
      'UV Ceti is a red dwarf 8.7 light-years away that flares up without warning.',
      'In 1952 it became 75 times brighter within 20 seconds.',
      'It circles a second red dwarf that looks almost the same.',
    ],
  },
  {
    id: 'upsilonCeti',
    name: 'Upsilon Ceti',
    at: place(30.0, -21.08, -1500),
    radius: 1200,
    surface: 'haze',
    seed: 13,
    ink: ['#2a1a14', '#0a0808', '#7a4a22', '#b07a3c', '#d0a870', '#ffd080'],
    air: { colour: '#ffa850', height: 0.03, thick: 2.2 },
    clouds: { colour: '#d89858', cover: 0.34, kind: 1 },
    line: 'Lakes as dark as ink under a sky of orange fog.',
    facts: ['Upsilon Ceti is a red giant almost 300 light-years away.'],
  },
  {
    id: 'epsilonCeti',
    name: 'Epsilon Ceti',
    at: place(39.89, -11.87, 3800),
    radius: 1800,
    kind: 'giant',
    surface: 'storms',
    seed: 31,
    mix: [0.06, 15, 0.3, 0.9],
    ink: ['#2a0c4c', '#6a2a8c', '#d8589c', '#ffc8b8', '#40c8c0', '#f8e0f0'],
    air: { colour: '#e08cff', height: 0.013 },
    line: 'Violet winds that never agree on a direction.',
    facts: ['Epsilon Ceti is really two stars. They circle each other in less than three years.'],
  },
  {
    id: 'piCeti',
    name: 'Pi Ceti',
    at: place(41.03, -13.86, -4200),
    radius: 850,
    surface: 'craters',
    seed: 8,
    mix: [0.6, 1, 0.8, 0.02],
    ink: ['#2c2c40', '#7c5c74', '#a07c8c', '#c8a8a8', '#f0dcd8', '#000000'],
    air: null,
    line: 'Old as anything. Every hole has a story, most of them are short.',
    facts: ['Pi Ceti is a hot blue-white star almost 400 light-years away.'],
  },
  // moons, all of them invented
  {
    id: 'barnacle',
    name: 'Barnacle',
    at: off(S.diphda, 2600, 1300, -2900),
    radius: 300,
    kind: 'moon',
    surface: 'craters',
    seed: 41,
    mix: [0.8, 0.8, 1, -0.2],
    ink: ['#54505c', '#8c8890', '#b0aaac', '#ccc4c0', '#f4f0ea', '#000000'],
    air: null,
    line: 'A small moon that holds on tight.',
  },
  {
    id: 'lantern',
    name: 'Lantern',
    at: off(S.tauCeti, -3000, -700, 1700),
    radius: 260,
    kind: 'moon',
    surface: 'crystal',
    seed: 42,
    mix: [0.8, 1, 1.6, 0],
    ink: ['#4c2410', '#a05018', '#ffb040', '#ff8020', '#ffd060', '#fff0d0'],
    air: null,
    line: 'The city calls it Lantern. It never goes out.',
  },
  {
    id: 'ambergris',
    name: 'Ambergris',
    at: off(S.batenKaitos, 1500, 2500, 3300),
    radius: 380,
    kind: 'moon',
    surface: 'salt',
    seed: 43,
    mix: [0.8, 0.12, 1, 0],
    ink: ['#c8a860', '#7c9870', '#e8d8a0', '#a87858', '#d8d0b8', '#6c5848'],
    air: null,
    clouds: null,
    line: 'Grey, waxy and precious to those who know.',
  },
  {
    id: 'spindrift',
    name: 'Spindrift',
    at: off(S.kaffaljidhma, -1700, 900, 2100),
    radius: 220,
    kind: 'moon',
    surface: 'ice',
    seed: 44,
    mix: [1.4, 0.5, 1.6, 0.8],
    ink: ['#3c7c80', '#a8e8dc', '#1c5a60', '#40ffb0', '#b0ff60', '#60ad98'],
    air: null,
    line: 'Blown off a wave that froze long ago.',
  },
  {
    id: 'baleen',
    name: 'Baleen',
    at: off(S.menkar, 6200, 4300, 5600),
    radius: 440,
    kind: 'moon',
    surface: 'forest',
    seed: 45,
    mix: [0.24, 0.8, 1.5, 0],
    ink: ['#183c70', '#081030', '#1c3c70', '#3c78b8', '#5c6c8c', '#a0ff60'],
    air: { colour: '#78b0ff', height: 0.03, thick: 0.7 },
    clouds: { cover: 0.1, kind: 1 },
    line: 'Blue leaves, as fine as the plates in your mouth.',
  },
  {
    id: 'remora',
    name: 'Remora',
    at: off(S.menkar, -5200, 5400, 4200),
    radius: 300,
    kind: 'moon',
    surface: 'lava',
    seed: 46,
    mix: [1, 0.8, 1, 0.8],
    ink: ['#101c1c', '#28403c', '#4c6c60', '#08d880', '#60ffa0', '#e0ffb0'],
    air: null,
    line: 'It clings to the giant and glows green with envy.',
  },
  {
    id: 'cuttle',
    name: 'Cuttle',
    at: off(S.nuCeti, 2300, -1500, 2700),
    radius: 320,
    kind: 'moon',
    surface: 'opal',
    seed: 47,
    mix: [0.07, 1.3, 1.2, 0],
    ink: ['#140a08', '#40181c', '#703020', '#ffb040', '#ff5080', '#80ffe0'],
    air: null,
    line: 'Changes its colours when it thinks nobody is looking.',
  },
  {
    id: 'sprat',
    name: 'Sprat',
    at: off(S.thetaCeti, -2400, 1800, -1900),
    radius: 240,
    kind: 'moon',
    surface: 'dunes',
    seed: 48,
    mix: [0.02, 0.8, 0.6, 1],
    ink: ['#5c8c94', '#98c0b8', '#2c5c70', '#548c94', '#c8dcd0', '#ff60a0'],
    air: null,
    clouds: null,
    line: 'Small, silver and always in a hurry.',
  },
];

const CETUS_CLOUDS = [
  cloud(between(S.diphda, S.tauCeti, 0.36, 0, 300, -700), 2700, [1, 0.8, 1.15], '#ff8a5a', '#4a1470'),
  cloud(between(S.diphda, S.tauCeti, 0.7, 500, -600, 1000), 2300, [1.1, 0.85, 0.95], '#56d4ee', '#12246e'),
  cloud(between(S.tauCeti, S.batenKaitos, 0.47, -700, 200, 0), 1900, [0.85, 1.15, 0.9], '#ff62b0', '#1b2a80'),
  cloud(between(S.batenKaitos, S.mira, 0.5, 800, -300, -300), 2900, [1.2, 0.8, 1], '#8f7bff', '#141c66'),
  cloud(between(S.mira, S.kaffaljidhma, 0.52, 1100, -400, 500), 2600, [1.3, 0.75, 1.1], '#ff4f86', '#1a1a70'),
  cloud(between(S.kaffaljidhma, S.menkar, 0.4, -900, 300, 1300), 2000, [1, 0.9, 1], '#ffa066', '#5a1660'),
  cloud(between(S.epsilonCeti ?? place(39.89, -11.87, 3800), S.mira, 0.45, 0, -600, 0), 2400, [1.1, 0.8, 1.2], '#60e0c0', '#1c2c78'),
  // the Skull Nebula: the outer layers of a dying star, a hollow shell
  cloud(place(11.76, -11.87, -1600), 2500, [1, 1.12, 0.94], '#5ce0d8', '#a02860', 1),
];

const CETUS = {
  id: 'cetus',
  name: 'Cetus',
  line: 'Through the constellation of the whale, from star to star.',
  sky: { cool: ['#2a1f62', '#1c6581'], warm: ['#ac2d7a', '#e77249'], natural: 0, stars: 1, seed: 0, tint: [1, 1, 1], haze: HAZE },
  sun: OUTRUN_SUN,
  start: {
    position: v3()
      .copy(S.diphda)
      .addScaledVector(toSun, -5600 * GROWTH)
      .add(v3(-500, 620, 1200).multiplyScalar(GROWTH)),
    lookAt: S.diphda,
  },
  bodies: CETUS_WORLDS.map(grown),
  clouds: CETUS_CLOUDS,
  homes: {
    dolphin: 'diphda',
    orca: 'batenKaitos',
    narwhal: 'kaffaljidhma',
    manta: 'xiCeti',
    hammerhead: 'etaCeti',
    spermwhale: 'm77', // it is also called the Squid Galaxy
    // nomads: from world to world and back again
    humpback: ['diphda', 'lhs1140b', 'thetaCeti', 'batenKaitos'],
    bluewhale: ['lhs1140b', 'batenKaitos', 'epsilonCeti', 'kaffaljidhma', 'menkar'],
    whaleshark: ['menkar', 'xiCeti', 'upsilonCeti', 'thetaCeti', 'diphda'],
  },
  main: ['diphda', 'tauCeti', 'batenKaitos', 'mira', 'kaffaljidhma', 'menkar'],
};

/* ==================== the solar system ==================== */
/** distance from the Sun, angle around it in degrees, height above the plane */
const orbit = (distance, degrees, y = 0) =>
  v3(cos((degrees * PI) / 180) * distance, y, -sin((degrees * PI) / 180) * distance).multiplyScalar(SPREAD);
const O = {
  mercury: orbit(14500, 4, 600),
  venus: orbit(20000, 54, -900),
  earth: orbit(26000, 98, 700),
  mars: orbit(32000, 138, -700),
  jupiter: orbit(39500, 180, 1500),
  saturn: orbit(45500, 222, -1600),
  uranus: orbit(49000, 256, 1800),
  neptune: orbit(51500, 288, -2000),
  pluto: orbit(53000, 316, 3600),
};
const real = (world) => grown({ sleeps: false, light: [2.05, 1.95, 1.8], ...world });

const SOLAR_WORLDS = [
  {
    id: 'sun',
    name: 'The Sun',
    at: v3(),
    radius: 5000,
    kind: 'star',
    ink: ['#c04a08', '#ffa028', '#ffe8a0', '#fffbe8'],
    grain: 1.9,
    calm: 0.85,
    seed: 7,
    tilt: 7.25,
    line: 'Everything here circles it, you included.',
    facts: [
      'The Sun is 1.39 million kilometres wide. More than a million Earths would fit inside.',
      'Its surface has a temperature of about 5500 degrees Celsius.',
      'Its light needs a little over eight minutes to reach Earth.',
    ],
  },
  {
    id: 'mercury',
    name: 'Mercury',
    at: O.mercury,
    radius: 650,
    surface: 'mapRock',
    map: 'mercury',
    mix: [1, 0.7, 0.15, 1.1],
    ink: ['#f0e4d8', '#606060', '#000000', '#000000', '#000000', '#000000'],
    air: null,
    clouds: null,
    tilt: 0.03,
    lean: 0,
    fallback: { surface: 'craters', ink: ['#4a4440', '#8a8078', '#a89c90', '#c8bcae', '#f0e8de', '#000000'] },
    line: 'Small, grey and very, very fast.',
    facts: [
      'Mercury is the smallest planet, 4879 kilometres wide.',
      'From one noon to the next 176 Earth days pass, twice as long as its year.',
      'It has no moon and almost no air.',
    ],
  },
  {
    id: 'venus',
    name: 'Venus',
    at: O.venus,
    radius: 1150,
    surface: 'mapRock',
    map: 'venus',
    mix: [0.7, 0.12, 0.35, 1],
    known: [
      [65, 3, 9, 0.03],
      [-5, 105, 22, 0.012],
      [25, -77, 11, 0.013],
      [0, -160, 12, 0.012],
    ],
    ink: ['#ffe2b0', '#808080', '#ff5a10', '#000000', '#000000', '#000000'],
    air: { colour: '#ffcf80', height: 0.028, thick: 2.4 },
    clouds: { colour: '#f4dca8', cover: 0.42, kind: 1, height: 0.02 },
    tilt: 177.4,
    lean: 0,
    fallback: { surface: 'dunes', ink: ['#c88040', '#e0a860', '#8a4c24', '#c07a40', '#e8c890', '#000000'] },
    line: 'Under the clouds it glows like an oven.',
    facts: [
      'Venus is the hottest planet, about 465 degrees Celsius on the ground.',
      'It is almost as large as Earth, 12104 kilometres wide.',
      'It turns backwards, so the Sun rises in the west.',
    ],
  },
  {
    id: 'earth',
    name: 'Earth',
    at: O.earth,
    radius: 1200,
    surface: 'mapEarth',
    map: 'earth',
    extraMap: 'earth-clouds',
    nightMap: 'earth-night',
    ink: ['#2a8a9c', '#061c4a', '#000000', '#000000', '#000000', '#000000'],
    air: { colour: '#6cb4ff', height: 0.016, thick: 0.8 },
    clouds: { colour: '#ffffff', height: 0.012 },
    tilt: 23.4,
    lean: 0,
    show: [20, -25],
    fallback: { surface: 'ocean', ink: ['#2a8a9c', '#061c4a', '#4c6c30', '#8a7a48', '#6a5c4c', '#f0f2f6'] },
    line: 'Home. The only place where anybody has heard a whale.',
    facts: [
      'Earth is 12756 kilometres wide, and seven tenths of it are covered by sea.',
      'It is the only world on which life is known.',
      'Humpback whales swim up to 8000 kilometres from their feeding grounds to their nurseries.',
    ],
  },
  {
    id: 'moon',
    name: 'The Moon',
    at: off(O.earth, 3300, 700, 2500),
    radius: 520,
    kind: 'moon',
    surface: 'mapRock',
    map: 'moon',
    mix: [1, 0.55, 0.1, 1],
    known: [[-53, -169, 20, -0.012]],
    ink: ['#f4f0ea', '#606060', '#000000', '#000000', '#000000', '#000000'],
    air: null,
    clouds: null,
    tilt: 6.7,
    lean: 0,
    show: [10, 5],
    fallback: { surface: 'craters', ink: ['#3c3c40', '#8c8a88', '#a8a4a0', '#c4c0b8', '#f0ece4', '#000000'] },
    line: 'It pulls at every sea on Earth.',
    facts: [
      'The Moon is 3475 kilometres wide and always shows Earth the same side.',
      'The dark patches are plains of old lava. People once took them for seas.',
      'Twelve people have walked on it so far, all between 1969 and 1972.',
    ],
  },
  {
    id: 'mars',
    name: 'Mars',
    at: O.mars,
    radius: 820,
    surface: 'mapRock',
    map: 'mars',
    mix: [0.45, 0.35, 0.35, 1],
    // the great volcanoes, basins and canyons where they really are
    known: [
      [18.65, -133.8, 6, 0.05],
      [18.65, -133.8, 0.9, -0.008],
      [11.9, -104.1, 4.6, 0.032],
      [1.5, -112.9, 3.8, 0.026],
      [-8.4, -120.1, 4.6, 0.03],
      [40.5, -109.6, 10, 0.012],
      [25, 147.2, 5.4, 0.026],
      [0, -105, 32, 0.012],
      [-42.4, 70.5, 17, -0.022],
      [-49.7, -43, 11, -0.014],
      [12.9, 87, 9, -0.012],
      [-7.5, -87, 4.4, -0.02],
      [-10, -78, 5, -0.024],
      [-12, -69, 5, -0.026],
      [-13.5, -60, 5, -0.022],
      [-12, -50, 5, -0.016],
    ],
    ink: ['#f8dccc', '#606060', '#000000', '#000000', '#000000', '#000000'],
    show: [2, -92],
    photo: [1.25, 0.72],
    air: { colour: '#ffb48c', height: 0.014, thick: 0.35 },
    clouds: { colour: '#f8e4d8', cover: 0.02, kind: 1 },
    tilt: 25.2,
    lean: 0,
    fallback: { surface: 'dunes', ink: ['#b0502c', '#d07848', '#7c3018', '#a84c2c', '#d8a07c', '#000000'] },
    line: 'Red with rust, and full of places to swim through.',
    facts: [
      'Mars is 6792 kilometres wide, about half as wide as Earth.',
      'Olympus Mons is the highest volcano we know, about 22 kilometres high.',
      'A day on Mars lasts 24.7 hours. Two small moons circle it, Phobos and Deimos.',
    ],
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    at: O.jupiter,
    radius: 3300,
    kind: 'giant',
    surface: 'mapGas',
    map: 'jupiter',
    ink: ['#dccfc0', '#808080', '#000000', '#000000', '#000000', '#000000'],
    air: { colour: '#ffd8b0', height: 0.009, thick: 0.6 },
    tilt: 3.1,
    lean: 0,
    show: [-22, -58],
    fallback: { surface: 'bands', ink: ['#8a5a3c', '#c08a60', '#d8b48c', '#f0e2cc', '#c8603c', '#e8b090'], mix: [0.012, 1, 0.12, 0.8] },
    line: 'You could drop every other planet in and it would still have room.',
    facts: [
      'Jupiter is the largest planet, 142984 kilometres wide.',
      'It spins once in less than ten hours, faster than any other planet.',
      'The Great Red Spot is a storm wider than Earth.',
      'It has 95 known moons in the count of 2024.',
    ],
  },
  {
    id: 'io',
    name: 'Io',
    at: off(O.jupiter, 4600, 900, 5600),
    radius: 540,
    kind: 'moon',
    surface: 'mapRock',
    map: 'io',
    photo: [1.4, 0.8],
    mix: [0.5, 0, 0.3, 0.9],
    ink: ['#ffeeb0', '#808080', '#ff5a10', '#000000', '#000000', '#000000'],
    air: { colour: '#c8d8a0', height: 0.03, thick: 0.12 },
    clouds: null,
    fallback: { surface: 'lava', ink: ['#4c4420', '#a89840', '#e0d078', '#ff5a10', '#ff9a30', '#ffe080'] },
    line: 'It smells of sulphur, if you ask a whale.',
    facts: [
      'Io has more active volcanoes than any other world we know, over 400.',
      'Jupiter kneads it like dough, and that keeps it hot inside.',
      'It is 3643 kilometres wide.',
    ],
  },
  {
    id: 'europa',
    name: 'Europa',
    at: off(O.jupiter, -7600, 1600, 4200),
    radius: 490,
    kind: 'moon',
    surface: 'mapRock',
    map: 'europa',
    mix: [-0.5, 0.05, 0.12, 0.8],
    ink: ['#ece0d0', '#ffffff', '#000000', '#7c4c34', '#000000', '#000000'],
    air: null,
    clouds: null,
    fallback: { surface: 'ice', ink: ['#a89c8c', '#e8e4dc', '#8a5a40', '#000000', '#000000', '#6079ad'], mix: [1.2, 0.1, 0, 1.2] },
    line: 'There is a sea under the ice. Listen closely.',
    facts: [
      'Under its shell of ice Europa hides a salty ocean.',
      'It probably holds twice as much water as all the seas on Earth.',
      'The spacecraft Europa Clipper is on its way and arrives in 2030.',
    ],
  },
  {
    id: 'ganymede',
    name: 'Ganymede',
    at: off(O.jupiter, -5200, -2600, -9600),
    radius: 680,
    kind: 'moon',
    surface: 'mapRock',
    map: 'ganymede',
    mix: [0.8, 0.35, 0.15, 1],
    ink: ['#d8d0c4', '#808080', '#000000', '#000000', '#000000', '#000000'],
    air: null,
    clouds: null,
    fallback: { surface: 'craters', ink: ['#4c4640', '#8c847a', '#aca49a', '#c8c0b4', '#f4f0e8', '#000000'] },
    line: 'The biggest moon of all, and it knows.',
    facts: [
      'Ganymede is the largest moon in the solar system, wider than the planet Mercury.',
      'It is the only moon with a magnetic field of its own.',
    ],
  },
  {
    id: 'callisto',
    name: 'Callisto',
    at: off(O.jupiter, 9800, -1900, -8400),
    radius: 640,
    kind: 'moon',
    surface: 'craters',
    seed: 61,
    mix: [0.85, 1.2, 1.3, -0.45],
    ink: ['#3c3630', '#5c544a', '#7a7064', '#a49a8c', '#e4dccc', '#000000'],
    air: null,
    line: 'Hit by everything that ever came past.',
    facts: [
      'Callisto has one of the oldest and most cratered surfaces in the solar system.',
      'It is 4821 kilometres wide, almost as wide as Mercury.',
    ],
  },
  {
    id: 'saturn',
    name: 'Saturn',
    at: O.saturn,
    radius: 2950,
    kind: 'giant',
    surface: 'mapGas',
    map: 'saturn',
    ink: ['#fff4e0', '#808080', '#000000', '#000000', '#000000', '#000000'],
    air: { colour: '#ffe0a8', height: 0.01, thick: 0.6 },
    tilt: 26.7,
    lean: 0,
    ring: { profile: 'saturn', seed: 9, inner: 1.24, outer: 2.27, ink: ['#a89478', '#f0dfc0', '#d0c4b0'] },
    fallback: { surface: 'bands', ink: ['#a88c5c', '#c8ac78', '#dcc698', '#f0e4c4', '#e0c490', '#f0e4c4'], mix: [0.006, 0.8, 0.03, 0.6] },
    line: 'Swim through the rings. They are mostly snowballs.',
    facts: [
      'The rings of Saturn are bits of ice, from grains of dust to blocks as large as houses.',
      'They are hundreds of thousands of kilometres wide, but in most places only about ten metres thick.',
      'Saturn has 274 known moons, more than any other planet.',
      'It is 120536 kilometres wide and lighter than water.',
    ],
  },
  {
    id: 'titan',
    name: 'Titan',
    at: off(O.saturn, 8300, 3300, 4400),
    radius: 670,
    kind: 'moon',
    surface: 'haze',
    seed: 62,
    mix: [0.13, 0.9, 0, 0],
    ink: ['#241812', '#0a0806', '#6c4420', '#a87840', '#c89c60', '#000000'],
    air: { colour: '#ffb050', height: 0.04, thick: 2.6 },
    clouds: { colour: '#d8a058', cover: 0.3, kind: 1 },
    line: 'Rain, rivers and lakes, but nothing here is water.',
    facts: [
      'Titan is the only moon with thick air. It is denser than the air on Earth.',
      'Rain, rivers and lakes on Titan are made of liquid methane and ethane.',
      'It is 5150 kilometres wide.',
    ],
  },
  {
    id: 'enceladus',
    name: 'Enceladus',
    at: off(O.saturn, -6800, 2600, 4400),
    radius: 200,
    kind: 'moon',
    surface: 'mapRock',
    map: 'enceladus',
    blank: [0.97, 0.97, 0.97],
    mix: [0.35, 0.25, 0.5, 0.7],
    ink: ['#e8f0f8', '#ffffff', '#000000', '#000000', '#000000', '#000000'],
    air: null,
    clouds: null,
    fallback: { surface: 'ice', ink: ['#b8c8d8', '#f0f6fc', '#60a0b8', '#000000', '#000000', '#6079ad'], mix: [1, 0.4, 0, 1] },
    line: 'White as milk, with fountains at the south pole.',
    facts: [
      'Enceladus is only 504 kilometres wide, but a warm ocean lies under its ice.',
      'Fountains of water shoot out of cracks near its south pole and feed one of the rings of Saturn.',
      'No other world in the solar system reflects as much light.',
    ],
  },
  {
    id: 'uranus',
    name: 'Uranus',
    at: O.uranus,
    radius: 2000,
    kind: 'giant',
    surface: 'bands',
    seed: 63,
    mix: [0.004, 0.22, 0.05, 0.35],
    ink: ['#6fb4bc', '#8ccad0', '#a4dce0', '#c4ecee', '#b4e4e8', '#d8f4f4'],
    air: { colour: '#a8f0f8', height: 0.014, thick: 0.9 },
    tilt: 97.8,
    lean: 0,
    ring: { profile: 'uranus', seed: 11, inner: 1.6, outer: 2.02, ink: ['#5c6470', '#a0a8b0', '#8088a0'] },
    line: 'It lies on its side and rolls along.',
    facts: [
      'Uranus is tipped over by 98 degrees and rolls around the Sun on its side.',
      'Its rings are thin and dark. They were discovered in 1977.',
      'It is 51118 kilometres wide, about four times as wide as Earth.',
    ],
  },
  {
    id: 'neptune',
    name: 'Neptune',
    at: O.neptune,
    radius: 1950,
    kind: 'giant',
    surface: 'mapGas',
    map: 'neptune',
    mix: [1, 0.7, 1, 1],
    ink: ['#b4c0ff', '#808080', '#000000', '#000000', '#000000', '#000000'],
    air: { colour: '#80c0ff', height: 0.013, thick: 1 },
    tilt: 28.3,
    lean: 0,
    fallback: { surface: 'bands', ink: ['#3c70a8', '#5890c4', '#78acd8', '#a8d0ec', '#486c9c', '#d0e8f8'], mix: [0.008, 0.6, 0.08, 0.4] },
    line: 'The last giant before the dark. Mind the wind.',
    facts: [
      'The fastest winds in the solar system blow on Neptune, up to about 2000 kilometres an hour.',
      'It needs 165 years to go around the Sun once.',
      'Its place was calculated before anybody saw it, in 1846.',
    ],
  },
  {
    id: 'triton',
    name: 'Triton',
    at: off(O.neptune, 3600, 1800, 3500),
    radius: 440,
    kind: 'moon',
    surface: 'mapRock',
    map: 'triton',
    blank: [0.565, 0.545, 0.515],
    mix: [0.6, 0.2, 0.2, 0.9],
    ink: ['#f4e4dc', '#c0c0c0', '#000000', '#000000', '#000000', '#000000'],
    air: { colour: '#c0d0ff', height: 0.02, thick: 0.1 },
    clouds: null,
    tilt: 157,
    lean: 0,
    fallback: { surface: 'ice', ink: ['#a89c98', '#e8dcd4', '#7c6c6c', '#000000', '#000000', '#6079ad'], mix: [0.7, 0.2, 0, 1] },
    line: 'It goes around the wrong way and does not care.',
    facts: [
      'Triton is the only large moon that circles its planet backwards.',
      'It was probably caught by Neptune long ago.',
      'Geysers of nitrogen rise from its ice. The ground is colder than minus 230 degrees Celsius.',
    ],
  },
  {
    id: 'pluto',
    name: 'Pluto',
    at: O.pluto,
    radius: 400,
    surface: 'heart',
    seed: 64,
    ink: ['#6c4430', '#a88468', '#dcd0c0', '#3c241c', '#c8ac90', '#000000'],
    air: { colour: '#90b8ff', height: 0.03, thick: 0.14 },
    clouds: null,
    tilt: 122.5,
    lean: 0,
    show: [20, -96],
    line: 'Far out, very cold, and it has a heart.',
    facts: [
      'Pluto carries a bright plain in the shape of a heart. It is made of frozen nitrogen.',
      'It is about 2377 kilometres wide, smaller than our Moon.',
      'Next to the heart lies a dark region that was first nicknamed the Whale.',
      'Since 2006 it counts as a dwarf planet. The spacecraft New Horizons flew past in 2015.',
    ],
  },
].map(real);

const SOLAR = {
  id: 'solar',
  name: 'The Solar System',
  line: 'The real planets and moons, closer together than they really are.',
  sky: { natural: 1, stars: 1.25, seed: 0, tint: [0.22, 0.9, 0.16], haze: 0.000004 / SPREAD },
  sun: { style: 'body', position: v3(), radius: 5000 * GROWTH, light: v3(2.5, 2.38, 2.2) },
  start: {
    position: v3()
      .copy(O.earth)
      .add(v3(2300, 900, 4100).multiplyScalar(GROWTH)),
    lookAt: O.earth,
  },
  bodies: SOLAR_WORLDS,
  clouds: [
    // dust between Mars and Jupiter, and far out beyond Neptune
    cloud(between(O.mars, O.jupiter, 0.45, 0, 900, 600), 2400, [1.3, 0.6, 1.1], '#e8c090', '#3c2c34'),
    cloud(between(O.neptune, O.pluto, 0.5, 900, 600, -900), 2100, [1.1, 0.8, 1], '#90b8f0', '#28304c'),
  ],
  homes: {
    dolphin: 'earth',
    manta: 'earth',
    hammerhead: 'mars', // round the highest mountains of all
    spermwhale: 'jupiter',
    narwhal: 'europa',
    orca: 'neptune',
    humpback: ['earth', 'europa', 'titan', 'enceladus'],
    bluewhale: ['earth', 'jupiter', 'saturn', 'uranus', 'neptune'],
    whaleshark: ['earth', 'jupiter', 'saturn', 'titan'],
  },
  main: ['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'mercury', 'venus'],
};

export const VOYAGES = { cetus: CETUS, solar: SOLAR };

/* ==================== endless skies ==================== */
/** turns a colour around the colour wheel. turn: 0..1, richer and lighter are factors */
export function shiftHue(hex, turn, richer = 1, lighter = 1) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((c) => c / 255);
  const high = Math.max(r, g, b);
  const low = Math.min(r, g, b);
  const range = high - low;
  let hue = 0;
  if (range > 0) hue = high === r ? ((g - b) / range + 6) % 6 : high === g ? (b - r) / range + 2 : (r - g) / range + 4;
  const light = Math.min(0.97, ((high + low) / 2) * lighter);
  const full = range === 0 ? 0 : Math.min(1, (range / (1 - Math.abs(high + low - 1) || 1)) * richer);
  const at = ((hue / 6 + turn) % 1) + 1;
  const f = (k) => {
    const t = (k + at * 12) % 12;
    return Math.round((light - full * Math.min(light, 1 - light) * Math.max(-1, Math.min(t - 3, 9 - t, 1))) * 255);
  };
  return '#' + [f(0), f(8), f(4)].map((c) => c.toString(16).padStart(2, '0')).join('');
}

const SYLLABLES = {
  first: ['Ve', 'Ka', 'Tho', 'Mi', 'Or', 'Sa', 'Ish', 'Lu', 'Ny', 'Pe', 'Qua', 'Ru', 'Se', 'Ul', 'Za', 'Ei', 'Ba', 'Cy', 'Do', 'Fa'],
  middle: ['lo', 'ri', 'na', 'mu', 'the', 'da', 'se', 'ka', 'ru', 'li', 'mo', 'va', '', '', ''],
  last: ['ra', 'on', 'is', 'une', 'ath', 'eia', 'os', 'el', 'une', 'yx', 'ora', 'im', 'ea', 'us'],
};
const LINES = {
  ocean: ['More shore than you could swim in a year.', 'Deep, wide and a little bit salty.'],
  city: ['Nobody has ever turned the lights off here.', 'The streets are humming before you do.'],
  storms: ['The weather report is always the same: yes.', 'Every wind here has a name and a temper.'],
  bands: ['Striped like a towel left in the sun.', 'It turns so fast that the clouds get dizzy.'],
  ember: ['Bring your own shade.', 'It glows even when nobody is looking.'],
  ice: ['Quiet above, busy below.', 'Every crack is a letter from the deep.'],
  lava: ['The floor is lava. All of it.', 'Do not touch. Do sing.'],
  craters: ['It has kept every souvenir.', 'So many holes, so little cheese.'],
  dunes: ['The sand moves when you blink.', 'Someone combed it, very carefully.'],
  crystal: ['It rings if you knock.', 'Sharp, but in a friendly way.'],
  eyeball: ['It watches its star and nothing else.', 'One eye, never closed.'],
  forest: ['The trees whisper about you.', 'Green is only one of the choices.'],
  haze: ['Fog with a planet in it.', 'You smell it before you see it.'],
  reef: ['Every island thinks it is the first.', 'Shallow, bright and full of gossip.'],
  opal: ['Never the same colour twice.', 'Somebody polished it.'],
  salt: ['A paint box that tipped over.', 'Tastes better than it sounds.'],
};
const AIRS = {
  ocean: { colour: '#7fd8ff' },
  city: { colour: '#ff9a70', height: 0.012, thick: 0.45 },
  storms: { colour: '#58c8ff', height: 0.013 },
  bands: { colour: '#ffb0a0', height: 0.012 },
  ember: { colour: '#ff7a40', height: 0.012, thick: 0.8 },
  ice: null,
  lava: { colour: '#ff8a5a', height: 0.012, thick: 0.6 },
  craters: null,
  dunes: { colour: '#ffb888', height: 0.014, thick: 0.8 },
  crystal: { colour: '#b090ff', height: 0.01, thick: 0.4 },
  eyeball: { colour: '#80c0ff' },
  forest: { colour: '#ff9ac8', thick: 0.8 },
  haze: { colour: '#ffa850', height: 0.03, thick: 2.2 },
  reef: { colour: '#80e0ff' },
  opal: { colour: '#a0a0ff', height: 0.01, thick: 0.4 },
  salt: { colour: '#ffc8d8', height: 0.014, thick: 0.5 },
};
const GIANTS = ['bands', 'storms', 'ember'];
const inkOf = Object.fromEntries(
  CETUS_WORLDS.filter((w) => w.surface && w.kind !== 'moon' && w.id !== 'yzCeti' && w.id !== 'epsilonCeti').map((w) => [w.surface, w.ink]),
);

/** A new sky for every number: the same number always gives the same one */
export function createEndless(seed) {
  const random = createRandom(seed * 7919 + 13);
  const shuffle = (list) => {
    const rest = [...list];
    return list.map(() => rest.splice(Math.floor(random() * rest.length), 1)[0]);
  };
  const used = new Set();
  const nameIt = () => {
    for (;;) {
      const name = random.pick(SYLLABLES.first) + random.pick(SYLLABLES.middle) + random.pick(SYLLABLES.last);
      if (used.has(name) || name.length < 4 || /(.)\1\1/.test(name)) continue;
      used.add(name);
      return name;
    }
  };
  const kinds = shuffle(Object.keys(inkOf));
  const bodies = [];
  const free = (p, radius) =>
    p.length() < 50000 * SPREAD && bodies.every((b) => b.at.distanceTo(p) > b.radius * (b.ring ? 2.4 : 1) + radius + 5000 * SPREAD);
  const build = (at, radius, kind, main, surface) => {
    const turn = random() < 0.25 ? random.span(-0.05, 0.05) : random();
    const recolour = (hex) => shiftHue(hex, turn, random.span(0.85, 1.15), 1);
    const air = AIRS[surface];
    const name = nameIt();
    return {
      id: 'e' + seed + '-' + name.toLowerCase(),
      name,
      at,
      radius,
      kind,
      main,
      surface,
      seed: 1 + Math.floor(random() * 900),
      ink: inkOf[surface].map(recolour),
      air:
        air && kind !== 'moon'
          ? { ...air, colour: recolour(air.colour) }
          : random() < 0.4 && kind !== 'moon'
            ? { colour: shiftHue('#a0b0ff', random()), height: 0.012, thick: 0.35 }
            : null,
      clouds:
        random() < 0.75
          ? { cover: random.span(0.08, 0.32), kind: Math.floor(random() * 4), colour: shiftHue('#f0dce6', random(), 1, 1) }
          : null,
      tilt: random.span(-32, 32),
      lean: random.span(-24, 24),
      ring:
        (kind === 'giant' && random() < 0.6) || (kind === 'planet' && random() < 0.12)
          ? {
              profile: 'own',
              seed: Math.floor(random() * 900),
              inner: random.span(1.3, 1.5),
              outer: random.span(1.9, 2.5),
              ink: ['#b8607c', '#f8caa0', '#a896dc'].map((hex) => shiftHue(hex, turn, 0.8)),
            }
          : undefined,
      line: random.pick(LINES[surface]),
      facts: [],
    };
  };
  const sizeOf = (surface) => (GIANTS.includes(surface) ? random.span(1700, 3000) : random.span(780, 1450)) * GROWTH;

  // one path of six worlds that wanders through space, then the ones beside the road
  const direction = random.ball().normalize();
  direction.y *= 0.3;
  let at = direction
    .clone()
    .normalize()
    .multiplyScalar(-34000 * SPREAD);
  const way = direction.clone().normalize();
  const count = 9 + Math.floor(random() * 5);
  for (let i = 0; i < count; i++) {
    const surface = kinds[i % kinds.length];
    const radius = sizeOf(surface);
    const main = i < 6;
    let p = v3();
    for (let attempt = 0; attempt < 400; attempt++) {
      if (main && i === 0) p.copy(at);
      else if (main) {
        const bend = random.ball(v3()).multiplyScalar(1.15);
        bend.y *= 0.6;
        p.copy(at).addScaledVector(v3().copy(way).add(bend).normalize(), random.span(12500, 18500) * SPREAD);
      } else {
        const beside = bodies[Math.floor(random() * 6)].at;
        const d = random.ball(v3()).normalize();
        d.y *= 0.7;
        p.copy(beside).addScaledVector(d.normalize(), random.span(11000, 17000) * SPREAD);
      }
      if (free(p, radius)) break;
    }
    bodies.push(build(p, radius, GIANTS.includes(surface) ? 'giant' : 'planet', main, surface));
    if (main) at = p;
  }
  // moons for some of them, each with a recipe that its planet does not have
  for (const planet of bodies.filter((b) => b.radius > 1100 * GROWTH)) {
    if (random() > 0.55) continue;
    const surface = random.pick(
      ['ice', 'lava', 'craters', 'crystal', 'salt', 'opal', 'dunes', 'forest'].filter((id) => id !== planet.surface),
    );
    const radius = random.span(190, 430) * GROWTH;
    const d = random.ball(v3()).normalize();
    const p = v3()
      .copy(planet.at)
      .addScaledVector(d, planet.radius * random.span(planet.ring ? 3 : 2.4, 3.8) + radius);
    if (bodies.some((b) => b !== planet && b.at.distanceTo(p) < b.radius * 2.6 + radius + 1500 * GROWTH)) continue;
    bodies.push(build(p, radius, 'moon', false, surface));
  }

  const main = bodies.filter((b) => b.main);
  const turn = random();
  const sunTurn = random() < 0.4 ? 0 : random();
  const sunAt = main[0].at
    .clone()
    .sub(main[5].at)
    .setY(0)
    .normalize()
    .applyAxisAngle(v3(0, 1, 0), PI + random.span(-0.7, 0.7));
  const sunInk = OUTRUN_SUN.ink.map((hex) => shiftHue(hex, sunTurn));
  const light = linear(sunInk[1])
    .add(linear(sunInk[2]))
    .lerp(v3(1, 1, 1), 0.35);
  light.multiplyScalar(6.4 / (light.x + light.y + light.z));
  const tint = v3(1, 1, 1).lerp(linear(shiftHue('#c080ff', turn)).multiplyScalar(2.2), 0.6);
  const clouds = [];
  for (let i = 0; i < 5; i++) {
    const hue = random();
    clouds.push(
      cloud(
        between(main[i].at, main[i + 1].at, random.span(0.4, 0.6), random.span(-900, 900), random.span(-900, 900), random.span(-900, 900)),
        random.span(1700, 2900),
        [random.span(0.85, 1.3), random.span(0.7, 1), random.span(0.85, 1.2)],
        shiftHue('#ff6a8a', hue),
        shiftHue('#2a1a78', hue + random.span(-0.15, 0.15)),
        random() < 0.25 ? 1 : 0,
      ),
    );
  }
  const first = main[0];
  const from = v3(sunAt.x, 0, sunAt.z).normalize();
  // begin where the first world stands in front of the sun and nothing else is in the way
  let startAt = null;
  let widest = -Infinity;
  for (let i = 0; i < 24; i++) {
    const p = first.at
      .clone()
      .addScaledVector(from, -first.radius * (first.ring ? 5 : 4.1))
      .add(v3(i % 2 ? 1 : -1, 0.6, 1).multiplyScalar(first.radius * 0.12 * i))
      .add(v3(-300 * GROWTH, first.radius * 0.5, 500 * GROWTH));
    const space = Math.min(...bodies.filter((b) => b !== first).map((b) => b.at.distanceTo(p) - b.radius));
    if (space > widest) [widest, startAt] = [space, p];
    if (space > 4000 * SPREAD) break;
  }
  return {
    id: 'endless',
    seed,
    name: 'The ' + nameIt() + ' Sky',
    line: 'Nobody has ever been here before you.',
    sky: {
      cool: ['#2a1f62', '#1c6581'].map((hex) => shiftHue(hex, turn)),
      warm: ['#ac2d7a', '#e77249'].map((hex) => shiftHue(hex, turn + random.span(-0.12, 0.12))),
      natural: 0,
      stars: random.span(0.8, 1.3),
      seed: 1 + Math.floor(random() * 60),
      tint: tint.toArray(),
      haze: HAZE,
    },
    sun: {
      style: 'sliced',
      position: v3(from.x * cos(0.31), sin(0.31), from.z * cos(0.31)).multiplyScalar(130000 * SPREAD),
      radius: random.span(22000, 36000) * SPREAD,
      light,
      ink: sunInk,
    },
    start: { position: startAt, lookAt: first.at },
    bodies,
    clouds,
    homes: {}, // everybody finds the world that suits it, see life/homes.js
    main: main.map((b) => b.id),
  };
}
