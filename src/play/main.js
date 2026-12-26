// Starts the game, runs the clock, and moves between title, story, swimming, pause and finale. What belongs to one voyage is built in voyage.js.
import { audio } from '../audio/audio.js';
import { later } from '../core/clock.js';
import { min, v3 } from '../core/math.js';
import { prefs, savePrefs } from '../core/store.js';
import { SPECIES } from '../data/species.js';
import { VOYAGES } from '../data/voyages.js';
import { createAnimal } from '../life/animal.js';
import { chooseGraphics, graphicsNow, isGraphics } from '../render/graphics.js';
import { isDue, keepPace, resetPace, resize, takeDetail, view as screen, wantsRebuild, watch } from '../render/quality.js';
import { byTier, camera, canvas, renderer, scene, shared } from '../render/stage.js';
import { createEffects } from '../world/effects.js';
import { createAmbience } from './ambience.js';
import { createRoom } from './camera/room.js';
import { followOtherTabs } from './elsewhere.js';
import { createFrame } from './frame.js';
import { createHappenings } from './happenings.js';
import { createHelm } from './helm.js';
import { keepAwake, onBack } from './host.js';
import { createHud } from './hud.js';
import { createRate } from './hud/rate.js';
import { createInput } from './input.js';
import { listening } from './listening.js';
import { createMenus } from './menus.js';
import { toggleFullscreen } from './page/fullscreen.js';
import { createRebuild } from './rebuild.js';
import { createRules } from './rules.js';
import { calves, isFriend, lastVoyage, loadVoyage, logbook, resetVoyage, saveVoyage, state } from './state.js';
import { isWorld } from './story.js';
import { createTale } from './tale.js';
import { breathe, buildVoyage, finishLoading, raiseCurtain } from './voyage.js';
import { openWorkbench } from './workbench.js';

const CYAN = v3(0.05, 0.62, 1.05);
const PINK = v3(1.2, 0.05, 0.26);
const TIPS = [CYAN, CYAN, PINK, PINK]; // colours of the ribbons: left and right side fin, left and right tail tip
const WAKES = 8; // ribbons of light for animals that do something for you, see company.js

if (!__TEST__) renderer.debug.checkShaderErrors = false; // asking for errors makes the page wait for every single shader

/** everything that belongs to the voyage that is loaded, see voyage.js @type {any} */
let g = null;
/** the animal that you are, see life/animal.js @type {any} */
let player = null;
let busy = true; // something is being built, so nothing moves
let lost = false; // the graphics card has gone
let stirring = 0; // seconds for which everything still moves in a pause
let hasMore = false; // something has got ready, and there was no picture of it yet

const input = createInput();
const hud = createHud();
const rate = createRate();
const effects = createEffects();
const trails = effects.trails(4);
const wakes = effects.trails(WAKES);
const seen = { trip: () => g, player: () => player, hud };
const happenings = createHappenings({ ...seen, effects, trails, audio });
const helm = createHelm({ ...seen, input, roll: happenings.roll });
const { tick, draw } = createFrame({ ...seen, input, effects, trails, audio, happenings, helm, taps });
const room = createRoom(camera, () => player.position);
const menus = createMenus({
  start: (wish) => start({ ...wish, tells: true }),
  resume: () => (state.mode === 'finale' ? goOn() : pause(false)),
  restart: () => start({ voyage: state.voyage, seed: state.seed, species: state.species, auto: state.auto, fresh: true, tells: true }),
  turnPage: () => tale.turn(),
  skipTale: () => tale.skip(),
  leave,
  change,
  swimAs(species) {
    if (!isFriend(species)) return;
    swimAs(species);
    stirring = 1.6; // beside the menu the camera finds its place behind the new animal
    saveVoyage();
  },
  fullscreen: toggleFullscreen,
  makeRoom: room.make,
  ...listening,
  setAuto: helm.setAuto,
  voyages: VOYAGES,
  restored: () => rebuild.takeOver(),
  /** a place picked in the logbook: a sign shows the way, and the autopilot takes it */
  setCourse(id) {
    const thing = [...g.world.bodies, ...g.phenomena.list].find((o) => o.id === id);
    if (!thing) return;
    const { name, position, radius } = thing;
    helm.goTo({ kind: isWorld(thing) ? 'world' : 'sight', thing, name, position, radius });
  },
});

const rebuild = createRebuild({ ...seen, load, settle, helm, menus, audio });
const tale = createTale({ ...seen, menus, begin });

// ---------- a voyage ----------

let voyages = 0; // how many were loaded so far
let backstage = Promise.resolve(); // what still gets ready while the title is on the screen

/** loads a voyage up to the title. Without a picture nobody who waits for it goes on, and the words about that stay on the screen */
async function load(id, seed) {
  await build(id, seed).catch(giveUp);
  if (lost) await new Promise(() => {});
}
/** the picture is lost, or a voyage could not be built */
function giveUp(problem) {
  if (problem) console.error(problem);
  lost = true;
  audio.sleep();
  menus.show('lost');
}
async function build(id, seed) {
  busy = true;
  menus.show('loading');
  const began = performance.now();
  const tell = (share) => {
    menus.progress(share);
    if (__TEST__) console.log(`load ${share.toFixed(2)} at ${((performance.now() - began) / 1000).toFixed(2)} s`);
  };
  tell(0.02);
  const number = ++voyages;
  await backstage;
  await breathe();
  g?.dispose();
  g = null;
  hud.forget();
  takeDetail();
  loadVoyage(id, seed);
  resize();
  const lights = { effects, wakes, count: WAKES };
  g = await buildVoyage(id, seed, { ...lights, audio, on: happenings.on, onFill: (percent) => g.rules.fill(percent), tell });
  const { world, phenomena, life, swarms, flight, view, voyage } = g;
  swimAs(state.species);
  flight.put(world.start.position, world.start.lookAt);
  g.rules = createRules({ ...g, effects, audio, hud, onWake: (body) => state.alone && g.pilot.admire(body), onFinale: finale });
  g.rules.restore();
  menus.setVoyage({ ...voyage, bodies: world.bodies }, phenomena.list);
  audio.piece(id, seed);
  g.ambience = createAmbience({ ...g, audio, effects, hud });
  screen.onResize = (height) => {
    swarms.pixels = height / Math.tan((29 * Math.PI) / 180) / 2;
    world.sky.size.value = height / 1080;
  };
  resize();

  const rest = await raiseCurtain(new Set([...world.first, ...effects.meshes, player.mesh, life.calf?.mesh]), g.passes);
  tell(0.95);
  view.jump();
  state.mode = 'title';
  settle();
  tell(1);
  busy = false;
  const isOver = () => number !== voyages || lost;
  const onStep = () => (hasMore = true);
  backstage = finishLoading(g, rest, { isOver, onStep }).catch((problem) => console.warn('getting ready behind the title:', problem));
}
/** lets everything find its place for a second, and draws it */
function settle() {
  for (let i = 0; i < 30; i++) tick(1 / 30);
  TIPS.forEach((_, i) => trails.fill(i, player.tips[i]));
  draw();
}

/** become another animal, right where you are */
function swimAs(id) {
  const species = SPECIES[id] ? id : 'humpback';
  const { view: size, eats } = SPECIES[species];
  const old = player;
  state.species = species;
  player = createAnimal(species, { seed: SPECIES[species].seed, detail: byTier('mid', 'mid', 'high'), skin: true, parent: scene });
  player.uniforms.uGlow.value = 1;
  g.company.forget(); // they do not know you any more
  g.flight.take(player);
  g.feeding.take(player);
  g.swarms.setPrey(eats, size);
  shared.uSize.value = size;
  old?.dispose();
  player.place();
  g.life.setPlayer(player, calves[species]);
  audio.prepare(species, player.seed);
  TIPS.forEach((colour, i) => {
    trails.set(i, colour, 0.22 * size);
    trails.fill(i, player.tips[i]);
  });
}

// ---------- modes ----------

/** fresh: from the beginning. tells: with its story, if that has not been told yet */
async function start({ voyage = state.voyage, seed = state.seed, species = state.species, auto = false, fresh = false, tells = false }) {
  if (busy) return;
  audio.start();
  if (fresh || !g || voyage !== state.voyage || (voyage === 'endless' && seed !== state.seed)) {
    if (fresh) {
      Object.assign(state, { voyage, seed });
      resetVoyage();
    }
    if (isFriend(species)) state.species = species;
    await load(voyage, seed);
  }
  if (species !== state.species && isFriend(species)) swimAs(species);
  if (tells && tale.isDue(fresh)) tale.start(auto);
  else begin(auto);
}
/** seconds: until the camera is beside you */
function begin(auto, seconds = 2.8) {
  audio.layers(g.rules.progress(), true);
  g.view.glide(seconds);
  state.mode = 'play';
  menus.hide();
  hud.forget(); // whatever happened while the title was on the screen is no news any more
  hud.show(true);
  g.flight.boost = 0.3;
  helm.begin(auto);
  if (!document.hidden) audio.start(); // you may have looked away while it was loading
  canvas.focus({ preventScroll: true });
  saveVoyage();
}

function pause(on) {
  if (state.mode === 'finale') return showEnding(); // nobody has to wait for the words
  if (lost || (state.mode !== 'play' && state.mode !== 'paused')) return;
  state.mode = on ? 'paused' : 'play';
  stirring = 0;
  g.rules.silence();
  if (on) {
    audio.sleep();
    saveVoyage();
    menus.show('pause');
  } else {
    menus.hide();
    audio.start();
    canvas.focus({ preventScroll: true });
    last = performance.now();
  }
}

function leave() {
  g.rules.silence();
  saveVoyage();
  hud.show(false);
  audio.start();
  state.mode = 'title';
  g.company.forget();
  g.rules.jump();
  happenings.forget();
  g.flight.put(g.world.start.position, g.world.start.lookAt);
  g.feeding.take(player);
  helm.setAuto(false, true);
  g.view.giveBack();
  g.view.jump();
  menus.show('title');
}

function finale() {
  g.rules.silence();
  g.company.forget();
  happenings.forget();
  state.mode = 'finale';
  hud.show(false);
  g.view.startFinale();
  audio.mood('finale');
  tale.farewell();
  later(8.4, showEnding);
}
/** the words at the end of a voyage. Whoever is on another page already has read them */
function showEnding() {
  if (state.mode === 'finale' && !menus.open && !lost) menus.show('finale');
}
function goOn() {
  state.mode = 'play';
  g.view.glide(3.5);
  hud.show(true);
  menus.hide();
}

// ---------- settings ----------

function change(key, value) {
  if (isGraphics(key)) return void changeGraphics(key, value);
  prefs[key] = value;
  savePrefs();
  if (key === 'sound') audio.mute(!value);
  menus.refresh();
}
async function changeGraphics(key, value) {
  if (busy) return;
  chooseGraphics(key, value);
  rate.show(graphicsNow().rate);
  if (wantsRebuild()) await rebuild.withGraphics();
  resetPace();
  resize();
  draw();
  menus.refresh();
}
// ---------- every frame ----------

function taps() {
  for (const tap of input.takeTaps()) {
    if (tap === 'mute') change('sound', !prefs.sound);
    else if (tap === 'fullscreen') toggleFullscreen();
    else if (tap === 'pause') {
      if (state.mode === 'paused' && menus.open === 'pause') pause(false);
      else if (['play', 'finale'].includes(state.mode)) pause(true);
    } else if (state.mode !== 'play') continue;
    else if (tap === 'auto') helm.toggle();
    else if (tap === 'steer') helm.take();
    else if (tap === 'camera') g.view.giveBack();
    else if (tap === 'call') g.rules.call();
    else if (tap === 'rollLeft' || tap === 'rollRight') happenings.roll(1, tap === 'rollRight' ? 1 : -1);
  }
}
/** Pausing does not wait for the next frame: right in the press the save file may be written, wherever the browser allows it only then */
const pauseNow = () => state.mode === 'play' && !busy && taps();
addEventListener('keydown', (e) => (e.code === 'KeyP' || e.code === 'Escape') && pauseNow());
addEventListener('click', (e) => /** @type {any} */ (e.target).closest?.('[data-tap="pause"]') && pauseNow());
onBack(() => {
  if (menus.open) return menus.goBack();
  if (!busy) pause(true);
  return true;
});

/** nobody has to touch the screen now: it swims by itself, the pages of the story turn, or the whale of the finale appears */
const goesOn = () => ({ play: state.auto, opening: tale.isAuto, finale: !menus.open })[state.mode] ?? false;

let last = 0; // when the last picture was drawn
function frame(time) {
  requestAnimationFrame(frame);
  keepAwake(goesOn() && !lost);
  if (!isDue(time)) return;
  const ms = time - last;
  last = time;
  if (busy || lost || !g) return;
  const dt = min(ms / 1000, 0.05);
  const hasMoved = room.step(dt);
  if (state.mode === 'paused') {
    if (stirring > 0) tick(dt);
    if (stirring > 0 || hasMoved || hasMore) draw();
    hasMore = false;
    stirring -= dt;
    return taps();
  }
  keepPace(ms);
  tick(dt);
  watch.time(draw);
  rate.count(time);
}

// ---------- the page ----------

let sizing = 0;
function redraw() {
  if (!g || lost) return;
  resize();
  if (!busy) draw();
}
addEventListener('resize', () => {
  clearTimeout(sizing);
  sizing = setTimeout(redraw, 90);
});
followOtherTabs({ rate, menus, redraw });
document.addEventListener('visibilitychange', () => {
  if (lost) return;
  if (document.hidden) {
    if (state.mode === 'play') pause(true);
    else audio.sleep();
    // a voyage may have begun while nobody looked, and in a pause there is something to hear while the volumes are on the screen
  } else if (state.mode !== 'loading' && (state.mode !== 'paused' || menus.isListening)) audio.start();
});
addEventListener('pagehide', () => state.mode === 'play' && saveVoyage());
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  saveVoyage();
  giveUp();
});

(async () => {
  const before = lastVoyage();
  state.species = before && isFriend(before.species) ? before.species : 'humpback';
  await load(before?.voyage ?? 'cetus', before?.seed ?? 1);
  menus.show('title');
  canvas.classList.add('on');
  rate.show(graphicsNow().rate);
  requestAnimationFrame((time) => {
    last = time;
    frame(time);
  });
})();

// on its own page the game can be installed and played offline
if (!__TEST__ && self === top && document.querySelector('link[rel=manifest]')) navigator.serviceWorker?.register('sw.js').catch(() => {});

if (__TEST__)
  openWorkbench(
    // complete resolves when everything that gets ready behind the title is there
    { parts: () => g, player: () => player, complete: () => backstage },
    {
      ...{ state, logbook, input, hud, menus, tale, effects, audio, camera, room, renderer, shared },
      ...{ tick, draw, start, swimAs, change, pause, finale, goOn, leave, setAuto: helm.setAuto, hold: (on) => (busy = on) },
    },
  );
