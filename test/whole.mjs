// The whole game without a page: main.js with its real voyages, animals, food, landmarks and rules, and a test has the clock and the hands.
// The screen, the sound card and the graphics card are stand-ins that only write down what they are asked for.
import { registerHooks } from 'node:module';
import { Group, Vector3 } from 'three';

/** modules that need a browser. Everything else is the code of the game */
const STANDINS = {
  '/src/render/stage.js': `import { PerspectiveCamera, Scene, Vector3 } from 'three';
    import { time } from '../core/clock.js';
    export const scene = new Scene(), camera = new PerspectiveCamera(60, 16 / 9, 1, 5000000), canvas = standins.element;
    export const renderer = new Proxy({ debug: {} }, { get: (known, name) => known[name] ?? (() => null) });
    export const device = { phone: false, chip: '', tier: 'mid', anisotropy: 1 };
    export const byTier = (low, mid, high) => ({ low, mid, high })[device.tier];
    export const shared = Object.fromEntries(['uLife', 'uBeat', 'uStill', 'uHaze', 'uVol', 'uSky'].map((name) => [name, { value: 0 }]));
    for (const name of ['uSunP', 'uSunlight', 'uTint', 'uBask']) shared[name] = { value: new Vector3(1, 1, 1) };
    Object.assign(shared, { uT: time, uOnce: { value: 1 }, uSize: { value: 1 } });`,
  '/src/render/quality.js': `import { graphicsNow } from './graphics.js';
    import { camera, device } from './stage.js';
    export const view = { width: 1600, height: 900, scale: 1, share: 1, tall: false, onResize: null };
    export function resize() {
      camera.aspect = view.width / view.height;
      camera.updateProjectionMatrix();
      view.onResize?.(view.height);
    }
    export const crispness = () => 0, isDue = () => true, keepPace = () => {}, resetPace = () => {}, watch = { time: (draw) => draw() };
    export const wantsRebuild = () => graphicsNow().detail !== device.tier, takeDetail = () => (device.tier = graphicsNow().detail);`,
  '/src/render/post.js': 'export const pictureMaterials = [], drawPicture = () => void standins.pictures.drawn++, rehearse = () => {};',
  '/src/render/bake.js': 'export const compilePasses = async () => {};',
  '/src/render/appear.js': 'export const hideAway = () => {}, appear = async () => {};',
  '/src/life/skins.js': `export const skinWidths = () => ({ relief: 1, colour: 1 }), reliefOf = () => null;
    export const paintSkin = () => ({ texture: null, dispose() {} }), prepareSkins = async () => {};`,
  '/src/world/world.js': `import { v3 } from '../core/math.js';
    import { createRecord } from './bodies/record.js';
    import { createSurvey } from './survey.js';
    /** plain balls without hills, where the worlds of the voyage are */
    export async function createWorld(voyage, { awake }) {
      if (standins.isBroken) throw new Error('no memory is left');
      const { start, clouds } = voyage;
      const bodies = voyage.bodies.map((spec, index) => {
        const { radius, ring } = spec;
        const axis = v3().copy(spec.axis ?? v3(0, 1, 0));
        return {
          ...createRecord(spec, { air: v3(1, 1, 1), awake: spec.sleeps === false || awake.includes(spec.id) }),
          ...{ index, axis, ground: () => 0, exactGround: () => 0, ring: ring ? { inner: ring.inner * radius, outer: ring.outer * radius, axis } : null },
        };
      });
      return {
        ...{ voyage, bodies, clouds, group: standins.group(), first: [], sky: { size: { value: 1 } } },
        ...{ sun: voyage.sun, start: { position: v3().copy(start.position), lookAt: v3().copy(start.lookAt) } },
        ...{ ...createSurvey(bodies, clouds), openNext: async () => false, prepare: async () => {}, dive: () => null, echo: () => [], update() {}, dispose() {} },
        ...{ waves: { send() {} }, marks: { add() {}, shade() {} } },
        vents: { list: [], clouds: () => [], on() {}, current: (p, push) => push, celebrate() {} },
      };
    }`,
  '/src/world/effects.js': `const trails = () => ({ fill() {}, set() {}, step() {}, shift() {} });
    export const createEffects = () => ({
      ...{ meshes: [], trails, update() {}, ring() {}, sonar() {}, bubbles() {}, sparks: (count, make) => void make(), grains: (count, look, make) => void make() },
      blow: (animal, strength) => standins.note('blow', animal, strength),
    });`,
  '/src/audio/audio.js': 'export const audio = standins.audio;',
  '/src/play/input.js': 'export const createInput = () => standins.hands;',
  '/src/play/hud.js': 'export const createHud = () => standins.hud;',
  '/src/play/hud/rate.js': 'export const createRate = () => ({ show() {}, count() {} });',
  '/src/play/menus.js': 'export const createMenus = (handlers) => Object.assign(standins.menus, { handlers });',
};
registerHooks({
  load(url, context, next) {
    const end = Object.keys(STANDINS).find((file) => url.endsWith(file));
    return end ? { format: 'module', source: STANDINS[end], shortCircuit: true } : next(url, context);
  },
});

/** what happened, one after the other: [what, ...details] */
export const events = [];
const note = (...what) => void events.push(what);

/* ---------- the browser ---------- */
let nextPicture = null; // what the game wants to do for the next picture
const listeners = {};
const listen = (type, handler) => (listeners[type] ??= []).push(handler);
const kept = new Map();
/** something that is kept from one visit to the next, see core/store.js */
export const saved = (key) => JSON.parse(kept.get('cetus2-' + key) ?? 'null');
/** the same game writes this in another tab */
export function inOtherTab(key, value) {
  kept.set('cetus2-' + key, JSON.stringify(value));
  for (const handler of listeners.storage) handler({ key: 'cetus2-' + key });
}
/** the locks that keep the screen on */
export const locks = new Set();
/** the tab goes to the background, or comes back. A browser takes the lock of the screen away then */
export function hideTab(isHidden) {
  document.hidden = isHidden;
  if (isHidden) locks.clear();
  for (const handler of listeners.visibilitychange) handler();
}
/** the graphics card takes the picture away */
export function losePicture() {
  for (const handler of listeners.webglcontextlost) handler({ preventDefault() {} });
}
/** the next voyage cannot be built */
export const breakWorlds = () => (globalThis.standins.isBroken = true);
async function lockScreen() {
  const lock = { release: () => locks.delete(lock) };
  locks.add(lock);
  return lock;
}
const element = { classList: { add() {}, remove() {} }, focus() {}, addEventListener: listen };
const page = { hidden: false, querySelector: () => null, getElementById: () => element, addEventListener: listen };
Object.assign(globalThis, {
  __TEST__: true,
  document: page,
  addEventListener: listen,
  requestAnimationFrame: (draw) => void (nextPicture = draw),
  localStorage: {
    get length() {
      return kept.size;
    },
    key: (i) => [...kept.keys()][i] ?? null,
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, value),
    removeItem: (key) => kept.delete(key),
  },
});
Object.defineProperty(globalThis, 'navigator', { value: { wakeLock: { request: lockScreen } }, configurable: true });

/* ---------- what the game sees and hears ---------- */
/** what the sound card would be doing */
export const sound = { isOn: false, isMuted: false, isMuffled: false, rush: 0, isSinging: false };
const audio = {
  ...{ kicks: [], now: 0, start: () => (sound.isOn = true), sleep: () => (sound.isOn = false) },
  ...{ inCloud: (on) => (sound.isMuffled = on), filterRush: (amount) => (sound.rush = amount) },
  ...{ mute: (on) => (sound.isMuted = on), follow: (part) => note('follow', part) },
  ...{ singStart: () => (sound.isSinging = true), singStop: () => (sound.isSinging = false) },
  splash: (strength, isLeap) => note('splash', isLeap),
};
/** the display. last: what it got to show in the last frame */
export const hud = { last: null };
/** what comes on the screen. drawn: how many pictures so far */
export const pictures = { drawn: 0 };
const lessons = (await import('../src/play/hud/lessons.js')).createLessons({ announce() {}, isBusy: () => false });
const display = {
  ...{
    hover() {},
    show() {},
    flash() {},
    forget: () => (note('forget'), lessons.forget()),
    teach: lessons.teach,
    learned: lessons.learned,
  },
  ...{
    say: (text) => note('say', text),
    tell: (text) => note('tell', text),
    arrive: (name) => note('arrive', name),
    update: (dt, view) => (hud.last = view),
  },
};
/** the hands, as play/input.js would tell it. taps, click and look are taken once, everything else lasts until it is changed */
export const hands = {
  ...{ steer: { x: 0, y: 0 }, lead: 'keys', steering: false, fast: false, sing: false, roll: 0, device: 'keys', hover: null },
  ...{ taps: [], click: null, look: null, takeFinger: () => null, ring() {} },
  takeTaps: () => hands.taps.splice(0),
  takeClick: () => take('click'),
  takeLook: () => take('look') ?? { x: 0, y: 0, zoom: 1, held: false },
};
function take(what) {
  const now = hands[what];
  hands[what] = null;
  return now;
}
/** the menus: which one is open, and what they can ask the game for */
export const menus = {
  ...{ open: null, tab: null, handlers: null, show: (name) => (menus.open = name), hide: () => (menus.open = null) },
  showSettings: (tab) => Object.assign(menus, { open: 'settings', tab }),
  get isListening() {
    return menus.open === 'settings' && menus.tab === 'sound';
  },
  ...{ progress() {}, refresh() {}, setVoyage() {} },
  /** a page of the story before a voyage */
  tell: (text) => ((menus.open = 'opening'), note('page', text)),
};
const silent = new Proxy(audio, { get: (known, name) => known[name] ?? (() => 0) });
globalThis.standins = { element, note, hands, pictures, hud: display, menus, audio: silent, group: () => new Group() };

/* ---------- playing ---------- */
const write = console.log;
console.log = (...words) => /^load |^everything is ready/.test(words[0]) || write(...words);
await import('../src/play/main.js');
while (menus.open !== 'title') {
  if (menus.open === 'lost') throw new Error('the game did not start, see above');
  await new Promise((go) => setTimeout(go, 5));
}
/** the handle that main.js has for tests: state, player, parts, start(), pause(), leave() and more */
export const { game } = globalThis;

/** lets seconds pass. each(): called after every step, true ends it. Returns how many seconds it took */
export function run(seconds, each = () => false, step = 1 / 30) {
  for (let t = 0; t < seconds; t += step) {
    game.tick(step);
    if (each()) return t;
  }
  return seconds;
}
/** the browser asks for the next picture, as it does all the time while somebody looks */
export const drawNext = () => nextPicture(performance.now());
/** a world or a landmark of the voyage */
export const placeOf = (id) => [...game.parts.world.bodies, ...game.parts.phenomena.list].find((place) => place.id === id);
/** puts the animal so many units above the ground of a world, level, on the side where `out` points */
export function putOver(world, height, out = new Vector3(0, 1, 0)) {
  const from = out.clone().normalize();
  const place = world.position.clone().addScaledVector(from, world.radius + height);
  const along = new Vector3(-from.y, from.x, 0).lengthSq() > 0.01 ? new Vector3(-from.y, from.x, 0) : new Vector3(1, 0, 0);
  game.parts.flight.put(place, place.clone().addScaledVector(along.normalize(), 100));
  game.parts.view.jump();
}
