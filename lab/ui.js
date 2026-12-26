// The interface without the game: paints an old screenshot behind it and plays scenes by name, so that every screen can be looked at quickly.
// test/ui/look.mjs drives it. window.ui: { scene(name), scenes, hud, menus, input, state, logbook, prefs, paintBackground(address) }, view: what the display is told in
// every frame, events: what the menus have asked the game for, taps: what the hands have
import { v3 } from '../src/core/math.js';
import { prefs } from '../src/core/store.js';
import { STARS } from '../src/data/constellation.js';
import { greatSunOf } from '../src/data/phenomena.js';
import { SPECIES } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { VOYAGES } from '../src/data/voyages.js';
import { createHud } from '../src/play/hud.js';
import { createInput } from '../src/play/input.js';
import { createMenus } from '../src/play/menus.js';
import { logbook, state } from '../src/play/state.js';
import { chooseGraphics, isGraphics, picture } from '../src/render/graphics.js';

const NAMES = {
  diphda: 'Diphda',
  tauCeti: 'Tau Ceti',
  batenKaitos: 'Baten Kaitos',
  mira: 'Mira',
  kaffaljidhma: 'Kaffaljidhma',
  menkar: 'Menkar',
  etaCeti: 'Eta Ceti',
  thetaCeti: 'Theta Ceti',
  iotaCeti: 'Iota Ceti',
  deltaCeti: 'Delta Ceti',
  xiCeti: 'Xi Ceti',
  muCeti: 'Mu Ceti',
  lambdaCeti: 'Lambda Ceti',
  nuCeti: 'Nu Ceti',
};
const cetus = {
  id: 'cetus',
  name: 'Cetus',
  main: Object.keys(STARS).filter((id) => STARS[id].main),
  homes: { orca: 'batenKaitos', dolphin: 'diphda', narwhal: 'kaffaljidhma', manta: 'tauCeti', spermwhale: 'galaxy' },
  bodies: Object.entries(NAMES).map(([id, name], i) => ({
    id,
    name,
    position: STARS[id].at,
    radius: 800 + ((i * 397) % 2200),
    sleeps: true,
    gloss: 'A warm sea world with mountains like whale backs',
    facts: [
      'Diphda is the brightest star of the Whale, an orange giant about 96 light-years away.',
      'Its name comes from Arabic and means the frog.',
      'Dolphins live in its warm seas once it is awake.',
    ],
  })),
};
const phenomena = [
  {
    id: 'galaxy',
    name: 'M77',
    position: v3(-24900, -7500, -8480),
    radius: 900,
    todo: 'Swim along its arms',
    facts: ['A spiral galaxy in Cetus.'],
  },
  {
    id: 'pulsar',
    name: 'Lighthouse',
    position: v3(12000, 6000, 3000),
    radius: 400,
    todo: 'Let the beams pass over you',
    facts: ['What is left of a heavy star.'],
  },
  {
    id: 'comet',
    name: 'Comet',
    position: v3(-3000, 2000, 24000),
    radius: 300,
    todo: 'Ride along in its tail',
    facts: ['A lump of ice and dust.'],
  },
  ...greatSunOf(VOYAGES.cetus),
];

const events = [];
const note =
  (name) =>
  (...values) => {
    events.push([name, ...values]);
    if (name === 'change' && isGraphics(values[0])) chooseGraphics(values[0], values[1]);
    else if (name === 'change') prefs[values[0]] = values[1];
    if (name === 'setVolume') prefs.volumes = { ...prefs.volumes, [values[0]]: values[1] };
    if (name === 'swimAs') state.species = values[0];
    if (name === 'setAuto') state.auto = values[0];
    if (name === 'resume') ((state.mode = 'play'), menus.hide());
    if (name === 'leave') ((state.mode = 'title'), menus.show('title'));
    if (name === 'start') ((state.mode = 'play'), (state.auto = values[0].auto), menus.hide(), hud.show(true));
  };
const input = createInput();
const hud = createHud();
const names = ['start', 'resume', 'restart', 'leave', 'change', 'swimAs', 'fullscreen', 'setAuto', 'setCourse', 'restored'];
names.push('setVolume', 'tryVolume', 'listen', 'turnPage', 'skipTale');
/** the painted picture moves aside for the panel */
const makeRoom = (place) =>
  (document.getElementById('view').style.transform = `translate(${(place?.x ?? 0) * 50}%, ${(place?.y ?? 0) * -50}%)`);
const menus = createMenus({ ...Object.fromEntries(names.map((name) => [name, note(name)])), makeRoom, voyages: { cetus } });
menus.setVoyage(cetus, phenomena);

/** what the rules would hand over in every frame */
const view = {
  song: 46,
  songNeeded: 100,
  sleeper: 'Baten Kaitos',
  mouth: 'closed',
  singing: false,
  companions: [],
  target: { name: 'Baten Kaitos', distance: 9400, x: 0.28, y: 0.3, behind: false },
  talk: null,
  hearing: null,
  position: v3(9000, 1000, 12000),
  forward: v3(-0.7, 0.1, -0.7).normalize(),
};
const target = view.target;
/** so many of a kind, who are at it ('on'), wait for your call ('ready') or rest ('rests') */
const some = (species, count, state) =>
  Array.from({ length: count }, () => ({ name: SPECIES[species].name, species, help: { words: texts.helps.words(species), state } }));
const calf = { name: texts.hud.calf(0), species: 'humpback' };
const company = [calf, ...some('orca', 3, 'on'), ...some('manta', 1, 'ready')];
const play = (changes) => {
  Object.assign(view, changes);
  state.mode = 'play';
  menus.hide();
  hud.show(true);
};
const SCENES = {
  loading() {
    menus.show('loading');
    menus.progress(0.63);
  },
  title: () => menus.show('title'),
  voyages: () => (menus.show('title'), menus.show('voyages')),
  animals: () => (menus.show('title'), menus.show('animals')),
  settings: () => (menus.show('title'), menus.showSettings('controls')),
  volume: () => (menus.show('title'), menus.showSettings('sound')),
  graphics: () => (menus.show('title'), menus.showSettings('graphics')),
  file: () => (menus.show('title'), menus.showSettings('file')),
  kept: () => (SCENES.pause(), menus.showSettings('file')),
  mix() {
    SCENES.pause();
    menus.showSettings('graphics');
    chooseGraphics('clouds', 'finest');
    menus.refresh();
    document.querySelector('.fold summary').click();
  },
  credits: () => (menus.show('title'), menus.show('credits')),
  lost: () => menus.show('lost'),
  pause: () => (play(), (state.mode = 'paused'), menus.show('pause')),
  question() {
    SCENES.pause();
    document.querySelector('[data-do="restart"]').click();
  },
  logbook() {
    play({});
    hud.update(0.016, view);
    SCENES.pause();
    menus.show('logbook');
  },
  known: () => (SCENES.logbook(), document.querySelector('#entries button').click()),
  unknown: () => (SCENES.logbook(), document.querySelector('#entries .unknown').click()),
  heard() {
    state.heard.add('mira');
    state.heard.add('pulsar');
    SCENES.logbook();
    document.querySelector('#logbookTabs [data-tab="worlds"]').click();
    document.querySelector('#entries .heard').click();
  },
  beasts() {
    SCENES.logbook();
    document.querySelector('#logbookTabs [data-tab="animals"]').click();
    document.querySelector('#entries [data-id="whaleshark"]').click();
  },
  finale() {
    Object.assign(state, { mode: 'finale', seconds: 2860, krill: 4210 });
    hud.show(false);
    menus.show('finale');
  },
  opening() {
    const pages = texts.story.openings.cetus;
    Object.assign(state, { mode: 'opening' });
    hud.show(false);
    menus.tell(pages[3], false);
  },
  /** its last page */
  ready: () => (SCENES.opening(), menus.tell(texts.story.openings.solar[3], true)),
  story() {
    menus.setVoyage(cetus, phenomena);
    for (const id of ['diphda', 'tauCeti', 'kaffaljidhma']) state.awake.add(id);
    SCENES.logbook();
    document.querySelector('#logbookTabs [data-tab="story"]').click();
    const line = document.querySelector('#entries [data-id="kaffaljidhma"]');
    line.scrollIntoView({ block: 'center' });
    line.click();
  },
  /** a world remembers */
  memory: () => (play({ song: 12, companions: company }), hud.tell(texts.story.parts.kaffaljidhma.memory)),
  steer: () => (play({ song: 0 }), hud.teach('steer')),
  hungry: () => ((state.species = 'narwhal'), play({ song: 0, songNeeded: 34 }), hud.teach('feed', { way: 'suction', food: 'halibut' })),
  feeding: () => play({ mouth: 'straining', song: 63, companions: company }),
  helpers: () => (
    play({
      mouth: 'open',
      companions: [
        ...some('spermwhale', 4, 'on'),
        ...some('whaleshark', 1, 'ready'),
        ...some('hammerhead', 12, 'rests'),
        ...some('dolphin', 7, 'on'),
      ],
      target: { ...target, name: texts.helped.food(texts.food.herring), distance: 740, isFound: true },
    }),
    hud.say(texts.helps.now('dolphin', false, { food: 'herring' }), 30)
  ),
  full: () => play({ mouth: 'full', song: 34, companions: company.slice(0, 1) }),
  arrival: () => (play({ target: null }), hud.arrive('Kaffaljidhma', 'A world of cracked ice, and something glows in the cracks')),
  talk: () => (
    play({ song: 100, talk: { name: 'Orca', trust: 0.67, x: 0.1, y: 0 }, target: { ...target, x: 3, y: 0.6 } }),
    hud.teach('talk')
  ),
  waking: () => play({ singing: true, song: 58, songNeeded: 41, hearing: { name: 'Diphda', wake: 0.59 }, companions: company }),
  news: () => (play({ song: 72, target: { ...target, x: 0.4, y: -0.8, behind: true } }), hud.say(texts.news.join('Orcas'), 30)),
  film: () => (play({ companions: company, target: null }), (state.auto = true), hud.say(texts.news.autoOn, 30)),
  mark: () => (
    play({ companions: company, target: { ...target, picked: true }, isYours: true }),
    (state.auto = true),
    hud.hover({ name: 'Kaffaljidhma', x: 0.3, y: 0.5 }),
    hud.say(texts.news.onTheWay({ kind: 'world', name: 'Baten Kaitos' }), 30)
  ),
};

Object.assign(picture, { width: 1536, height: 864 });
const canvas = document.getElementById('view');
async function paintBackground(address) {
  const picture = new Image();
  picture.src = address;
  await picture.decode();
  const k = Math.max(innerWidth / picture.width, innerHeight / picture.height);
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const [w, h] = [picture.width * k, picture.height * k];
  canvas.getContext('2d').drawImage(picture, (innerWidth - w) / 2, (innerHeight - h) / 2, w, h);
}
let last = performance.now();
(function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  window.ui.taps.push(...input.takeTaps());
  if (state.mode === 'play') hud.update(dt, view);
})(
  last,
  (window.ui = {
    taps: [],
    /** what this kind does for you, as the display says it */
    helps: texts.helps.words,
    hud,
    menus,
    input,
    state,
    logbook,
    view,
    events,
    prefs,
    paintBackground,
    scene: (name) => SCENES[name](),
    scenes: Object.keys(SCENES),
  }),
);
