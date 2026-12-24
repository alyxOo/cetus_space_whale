// Puts everything together: loads a voyage, runs the clock, and moves between title, swimming, pause and finale.
import { Euler, Quaternion } from 'three';
import { audio } from '../audio/audio.js';
import { advanceClock, forgetPlans, later, now } from '../core/clock.js';
import { clamp, cos, damp, exp, min, sin, v3 } from '../core/math.js';
import { chance } from '../core/random.js';
import { prefs, savePrefs } from '../core/store.js';
import { SPECIES } from '../data/species.js';
import { texts } from '../data/texts.js';
import { createEndless, VOYAGES } from '../data/voyages.js';
import { createAnimal } from '../life/animal.js';
import { createLife } from '../life/life.js';
import { prepareSkins } from '../life/skins.js';
import { appear, hideAway } from '../render/appear.js';
import { compilePasses } from '../render/bake.js';
import { drawPicture, pictureMaterials } from '../render/post.js';
import { crispness, frameDrawn, keepPace, resetPace, resize, view as screen } from '../render/quality.js';
import { camera, canvas, renderer, scene, shared } from '../render/stage.js';
import { createConstellation } from '../world/constellation.js';
import { createEffects } from '../world/effects.js';
import { createGates } from '../world/gates.js';
import { createKrill } from '../world/krill.js';
import { createPhenomena } from '../world/phenomena.js';
import { PREY_OF } from '../world/prey.js';
import { createRocks } from '../world/rocks.js';
import { createWorld } from '../world/world.js';
import { createAmbience } from './ambience.js';
import { createPilot } from './autopilot.js';
import { createCamera } from './camera.js';
import { createFeeding } from './feeding.js';
import { createFlight } from './flight.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createMenus } from './menus.js';
import { createPointing } from './pointing.js';
import { createRules } from './rules.js';
import { isFriend, lastVoyage, loadVoyage, logbook, resetVoyage, saveVoyage, state } from './state.js';
import { createWays } from './ways.js';

const CYAN = v3(0.05, 0.62, 1.05);
const PINK = v3(1.2, 0.05, 0.26);
const GOLD = v3(1, 0.42, 0.06);
const HELM = 4; // seconds without steering until the autopilot goes on

if (!__TEST__) renderer.debug.checkShaderErrors = false; // asking for errors makes the page wait for every single shader

const input = createInput();
const hud = createHud();
const effects = createEffects();
const trails = effects.trails(4);
/** everything that belongs to one voyage */
let g = null;
let player = null;
let busy = true;
let lost = false;
let breathIn = 16;
let turnIn = 0; // seconds in which it still turns toward its first goal by itself
let letGoIn = 0; // seconds until the autopilot takes the helm back
const drift = { heading: new Quaternion(), angles: new Euler(0, 0, 0, 'YXZ'), turn: new Quaternion() };
const a = v3();

const menus = createMenus({
  start,
  resume: () => (state.mode === 'finale' ? goOn() : pause(false)),
  restart: () => start({ voyage: state.voyage, seed: state.seed, species: state.species, auto: state.auto, fresh: true }),
  leave,
  change,
  swimAs(species) {
    if (!isFriend(species)) return;
    swimAs(species);
    saveVoyage();
  },
  fullscreen,
  setAuto,
  voyages: VOYAGES,
  /** a save file brought more: its worlds wake up here as well */
  restored: () => g?.rules.restore(),
  /** a place picked in the logbook: the marker shows the way, and the autopilot takes it */
  setCourse(id) {
    const place = g.world.bodies.find((o) => o.id === id) ?? g.phenomena.list.find((o) => o.id === id);
    if (!place) return;
    g.rules.setCourse(place);
    if (state.alone) g.pilot.goTo(place);
  },
});

// ---------- a voyage ----------

let voyages = 0; // how many were loaded so far
let backstage = Promise.resolve(); // what still gets ready while the title is on the screen

async function load(id, seed) {
  busy = true;
  menus.show('loading');
  const began = performance.now();
  const tell = (share) => {
    menus.progress(share);
    if (__TEST__) console.log(`load ${share.toFixed(2)} at ${((performance.now() - began) / 1000).toFixed(2)} s`);
  };
  tell(0.02);
  voyages++;
  await backstage;
  await breathe();
  if (g) {
    forgetPlans();
    for (const part of [g.life, g.constellation, g.phenomena, g.krill, g.gates, g.rocks, g.world]) part?.dispose?.();
    g = null;
  }
  const voyage = id === 'endless' ? createEndless(seed) : VOYAGES[id];
  loadVoyage(id, seed);
  resize();
  const passes = compilePasses(pictureMaterials);
  const skins = prepareSkins(state.species);
  const world = await createWorld(voyage, { awake: [...state.awake], onProgress: (share) => tell(0.04 + share * 0.6) });
  const phenomena = createPhenomena(voyage, world);
  const gates = createGates(world, world.group);
  const rocks = createRocks(world, world.group);
  const krill = createKrill(world, world.group);
  tell(0.7);
  await breathe();
  const life = createLife(world, effects, audio, { phenomena: phenomena.list });
  const constellation = id === 'cetus' ? createConstellation(world) : null;
  await skins;
  tell(0.8);

  const flight = createFlight({ world, phenomena, gates, rocks, krill, on: happenings() });
  const view = createCamera({ world, flight });
  g = { voyage, world, phenomena, gates, rocks, krill, life, constellation, flight, view };
  g.feeding = createFeeding({ krill, effects, audio, onFill: (percent) => g.rules.fill(percent) });
  const ways = createWays({ world, flight, rocks, krill });
  g.pilot = createPilot({ world, krill, gates, phenomena, life, flight, ways });
  const foodName = () => texts.hud.food[PREY_OF[SPECIES[state.species].feeding]];
  g.pointing = createPointing({ world, krill, gates, phenomena, life, flight, ways, view, foodName });
  swimAs(state.species);
  flight.put(world.start.position, world.start.lookAt);
  g.rules = createRules({ ...g, effects, audio, hud, onWake: (body) => state.alone && g.pilot.admire(body), onFinale: finale });
  g.rules.restore();
  menus.setVoyage({ ...voyage, bodies: world.bodies }, phenomena.list);
  audio.piece(id, seed);
  g.ambience = createAmbience({ ...g, audio, effects, hud });
  screen.onResize = (height) => {
    krill.pixels = height / Math.tan((29 * Math.PI) / 180) / 2;
    world.sky.size.value = height / 1080;
  };
  resize();

  // the first picture shows the sky, the largest worlds and the animal with its young. Everything else waits behind the curtain
  const first = new Set([...world.first, ...effects.meshes, player.mesh, life.calf?.mesh]);
  const rest = [];
  scene.traverse((o) => o.material && o.layers.isEnabled(0) && !first.has(o) && rest.push(o));
  rest.forEach(hideAway);
  await Promise.all([passes, ...[...first].filter(Boolean).map(appear)]);
  tell(0.95);
  view.jump();
  state.mode = 'title';
  for (let i = 0; i < 30; i++) tick(1 / 30);
  [0, 1, 2, 3].forEach((i) => trails.fill(i, player.tips[i]));
  draw();
  tell(1);
  busy = false;
  backstage = finishLoading(rest, voyages).catch((problem) => console.warn('getting ready behind the title:', problem));
}
/** the rest of the voyage gets ready in small steps, while the title is on the screen or you swim off already */
async function finishLoading(rest, number) {
  const { world, life } = g;
  const over = () => number !== voyages || lost;
  const steps = async function* () {
    for (const thing of rest) yield await appear(thing);
    while (await world.openNext()) yield;
    yield* life.prepare();
  };
  for await (const step of steps()) {
    if (over()) return step;
    await breathe();
  }
  if (__TEST__) console.log('everything is ready');
}
const breathe = () => new Promise((go) => setTimeout(go, 0));

/** become another animal, right where you are */
function swimAs(species) {
  if (!SPECIES[species]) species = 'humpback';
  const old = player;
  state.species = species;
  player = createAnimal(species, { seed: 1 + species.length * 17, detail: 'high', skin: true, parent: scene });
  player.uniforms.uGlow.value = 1;
  g.flight.take(player);
  g.feeding.take(player);
  g.krill.setPrey(PREY_OF[SPECIES[species].feeding], SPECIES[species].view);
  shared.uSize.value = SPECIES[species].view;
  old?.dispose();
  player.place();
  g.life.setPlayer(player);
  audio.prepare(species, player.seed);
  const s = player.spec.view;
  [CYAN, CYAN, PINK, PINK].forEach((colour, i) => {
    trails.set(i, colour, 0.22 * s);
    trails.fill(i, player.tips[i]);
  });
}

/** what happens on the way, told by play/flight.js */
const happenings = () => ({
  bump(rock, direction) {
    audio.bump();
    g.view.shake(0.3);
    const from = rock.position.clone().addScaledVector(direction, -rock.radius);
    const s = player.spec.view;
    effects.sparks(22, () => [
      from,
      chance
        .ball()
        .multiplyScalar(30 * s)
        .addScaledVector(direction, 40 * s),
      chance.span(0.5, 1.3),
      chance() < 0.5 ? GOLD : PINK,
      chance.span(0.2, 0.5) * s,
    ]);
  },
  gate(gate, chain) {
    audio.gate(min(6, chain));
    effects.ring(gate.position, gate.direction, gate.radius * 0.7, gate.radius * 2.4, 0.9, GOLD, {
      width: 0.05,
      speed: g.flight.speed * 0.6,
      power: 1,
    });
    hud.flash('gate');
    g.view.shake(0.16);
  },
  dive() {
    audio.inCloud(true);
    audio.splash(0.45, false);
    puff(16, 0.25);
  },
  breach() {
    audio.inCloud(false);
    audio.splash(1, true);
    puff(40, 0.6);
    g.view.shake(0.35);
    breathIn = 0.9; // up from the cloud it breathes out
  },
  touchGround() {},
  warp() {
    audio.gate(6);
    g.view.jump();
    g.view.shake(0.8);
    [0, 1, 2, 3].forEach((i) => trails.fill(i, player.position));
  },
  edge() {
    hud.say(texts.news.edge, 4);
  },
});
function puff(count, push) {
  const cloud = g.world.clouds.reduce((best, c) =>
    c.position.distanceTo(player.position) / c.radius < best.position.distanceTo(player.position) / best.radius ? c : best,
  );
  const s = player.spec.view;
  effects.sparks(count, () => [
    chance
      .ball()
      .multiplyScalar(7 * s)
      .addScaledVector(player.forward, -4 * s)
      .add(player.position),
    chance
      .ball()
      .multiplyScalar(16 * s)
      .addScaledVector(player.forward, g.flight.speed * push),
    chance.span(1.2, 2.8),
    cloud.light,
    chance.span(4, 11) * s,
  ]);
}

// ---------- modes ----------

async function start({ voyage = state.voyage, seed = state.seed, species = state.species, auto = false, fresh = false }) {
  if (busy) return;
  audio.start();
  if (fresh || !g || voyage !== state.voyage || (voyage === 'endless' && seed !== state.seed)) {
    const old = state.species;
    if (fresh) {
      Object.assign(state, { voyage, seed });
      resetVoyage();
    }
    state.species = isFriend(species) ? species : old;
    await load(voyage, seed);
  }
  if (species !== state.species && isFriend(species)) swimAs(species);
  begin(auto);
}

function begin(auto) {
  audio.layers(g.rules.progress(), true);
  g.view.glide(2.8);
  state.mode = 'play';
  menus.hide();
  hud.show(true);
  g.flight.boost = 0.3;
  input.pointer.inside = false; // the mouse still lies on the button. It steers once it moves
  turnIn = 3.5;
  setAuto(auto, true);
  canvas.focus({ preventScroll: true });
  saveVoyage();
}

function pause(on) {
  if (state.mode !== 'play' && state.mode !== 'paused') return;
  state.mode = on ? 'paused' : 'play';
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
  state.auto = state.helm = false;
  g.pointing.stop();
  g.pilot.stop();
  g.flight.put(g.world.start.position, g.world.start.lookAt);
  g.view.jump();
  menus.show('title');
}

function finale() {
  g.rules.silence();
  state.mode = 'finale';
  hud.show(false);
  g.view.startFinale();
  audio.mood('finale');
  later(8.4, () => state.mode === 'finale' && menus.show('finale'));
}
function goOn() {
  state.mode = 'play';
  g.view.glide(3.5);
  hud.show(true);
  menus.hide();
}

let lock = null;
/** the autopilot, on or off */
function setAuto(on, quiet = false) {
  if (state.auto === on && !state.helm && !quiet) return;
  state.auto = on;
  state.helm = false;
  if (on) g.pilot.start();
  else g.pilot.stop();
  g.pointing.stop();
  if (!quiet) {
    g.view.glide(2);
    hud.say(on ? texts.news.autoOn : texts.news.autoOff, 3);
    if (on) hud.learned('autopilot');
  }
  // keep the screen on while it swims by itself
  if (on)
    navigator.wakeLock?.request('screen').then(
      (l) => {
        lock?.release();
        lock = l;
      },
      () => {},
    );
  else {
    lock?.release();
    lock = null;
  }
}

/** you steer while the autopilot is on: it lets go, and goes on a few seconds after your hands are off */
function takeHelm() {
  if (!state.alone) return;
  state.helm = true;
  letGoIn = HELM;
  g.pilot.rest();
  g.pointing.stop();
  g.view.glide(1.1);
}
function giveBack() {
  state.helm = false;
  // where you were heading is where it goes on
  g.pilot.resume(g.pointing.ahead());
  g.pointing.stop();
  g.view.glide(2.4);
}
function watchHelm(dt) {
  if (!state.helm) return;
  const { goal } = g.pointing;
  // food and gates are close, those you still reach yourself
  if (input.steering || goal?.kind === 'food' || goal?.kind === 'gate') letGoIn = HELM;
  else if ((letGoIn -= dt) <= 0) giveBack();
}

function change(key, value) {
  prefs[key] = value;
  savePrefs();
  if (key === 'sound') audio.mute(!value);
  if (key === 'sharpness') {
    resetPace();
    resize();
    draw();
  }
  menus.refresh();
}
function fullscreen() {
  if (!document.fullscreenEnabled) return;
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(
    () => {},
  );
}

// ---------- every frame ----------

function taps() {
  for (const tap of input.takeTaps()) {
    if (tap === 'mute') change('sound', !prefs.sound);
    else if (tap === 'fullscreen') fullscreen();
    else if (tap === 'pause') {
      if (state.mode === 'play') pause(true);
      else if (state.mode === 'paused' && menus.open === 'pause') pause(false);
    } else if (state.mode !== 'play') continue;
    else if (tap === 'auto') state.helm ? giveBack() : setAuto(!state.auto);
    else if (tap === 'steer') takeHelm();
    else if (tap === 'call') g.rules.call();
    else if (tap === 'rollLeft' || tap === 'rollRight') roll(1, tap === 'rollRight' ? 1 : -1);
  }
}
function roll(halves, way) {
  player.turnOver(halves, way);
  audio.roll();
  hud.learned('roll');
}

function swimStep(dt) {
  watchHelm(dt);
  // singing, hurrying and rolling work at any time, also on top of the autopilot
  let sing = input.sing;
  let stick;
  if (state.alone) {
    stick = g.pilot.step(dt);
    sing ||= stick.sing;
    for (const tap of g.pilot.taps.splice(0)) {
      if (tap === 'call') g.rules.call();
      else if (tap === 'spin') roll(2, chance() < 0.5 ? 1 : -1);
      else roll(1, tap === 'rollRight' ? 1 : -1);
    }
  } else stick = steer(dt);
  if (input.fast) {
    stick.fast = true;
    stick.pace = 0;
    hud.learned('fast');
  }
  if (input.roll && Math.abs(player.turnedGoal - player.turned) < 1) roll(1, input.roll);
  g.flight.step(dt, stick);
  g.feeding.step(dt, { animal: player, flight: g.flight, singing: sing });
  g.rules.step(dt, sing);
  breath(dt, sing);
}
/** what your hands want */
function steer(dt) {
  const { pointing, flight } = g;
  const finger = input.takeFinger();
  if (input.lead !== 'touch') pointing.stop();
  else if (finger) {
    if (pointing.at(finger.x, finger.y) && !prefs.calm) navigator.vibrate?.(12); // it caught something, you can feel it
    hud.learned('steer');
  }
  if (pointing.busy) {
    turnIn = 0;
    return pointing.step(dt);
  }
  const stick = { ...input.steer };
  if (stick.x || stick.y) turnIn = 0;
  if (turnIn > 0) {
    turnIn -= dt;
    Object.assign(stick, flight.toward(a.subVectors(g.rules.target?.position ?? g.world.start.lookAt, player.position).normalize()));
  }
  if (Math.hypot(stick.x, stick.y) > 0.4) hud.learned('steer');
  return stick;
}
/** mammals come up for air. Out here they blow whenever they have been calm for a while, and right after leaving a cloud */
function breath(dt, singing) {
  if (!player.spec.blowholes || (breathIn -= dt) > 0) return;
  if (singing || g.flight.under || player.gape > 0.2) return void (breathIn = 1.5);
  breathIn = chance.span(26, 48);
  effects.blow(player, 1);
  audio.blow(player.species);
  for (let i = 1; i <= 2; i++) later(i * 2.6, () => player.gape < 0.2 && (effects.blow(player, 0.7), audio.blow(player.species)));
}

/** the animal hangs before the sun and swims on the spot */
function titleStep(dt) {
  const t = now();
  const { flight, world, view } = g;
  flight.speed = damp(flight.speed, 30 * flight.brisk, 1, dt);
  flight.yaw = cos(t * 0.13) * 0.03;
  flight.lift = flight.fast = flight.effort = 0;
  player.position.copy(world.start.position);
  player.position.y += sin(t * 0.5) * 0.7 * player.spec.view;
  view
    .titleHeading(player.heading)
    .multiply(drift.turn.setFromEuler(drift.angles.set(-0.06 * sin(t * 0.4), 1.38 + sin(t * 0.13) * 0.2, 0)));
  player.axes();
  flight.look();
  flight.velocity.copy(player.forward).multiplyScalar(24 * flight.brisk);
  player.voice = damp(player.voice, t % 12 > 9 ? 1 : 0, 2, dt);
}
function finaleStep(dt) {
  const { flight, view, constellation } = g;
  flight.step(dt, { x: -0.1, y: 0, fast: false });
  constellation?.finale(view.finaleSeconds);
}

function tick(dt) {
  advanceClock(dt);
  const { world, flight, view, feeding, krill } = g;
  taps();
  if (state.mode === 'play') swimStep(dt);
  else if (state.mode === 'finale') finaleStep(dt);
  else titleStep(dt);
  player.speed = flight.speed;
  player.swim(dt, { yaw: flight.yaw, lift: flight.lift, fast: flight.fast, effort: flight.effort });
  player.place();

  const eye = camera.position;
  krill.update(dt, eye, state.mode === 'play' ? feeding.hunter : null);
  g.gates.update(dt, eye);
  g.rocks.update(dt, eye, player.forward);
  g.phenomena.update(dt, eye, player);
  g.life.update(dt, player);
  world.update(dt, eye);
  g.constellation?.update(dt);
  effects.update(dt, { eye, velocity: flight.velocity });
  trails.step(dt, player.tips);
  if (state.mode === 'title') trails.shift(a.copy(flight.velocity).multiplyScalar(-dt));

  const { pilot } = g;
  view.update(dt, {
    mode: state.mode,
    auto: state.alone && state.mode === 'play',
    singing: g.rules?.voice,
    touch: input.device === 'touch',
    scene: pilot.scene,
    waking: g.rules?.hearing ?? (pilot.goal?.kind === 'world' && pilot.goal.thing.awake ? pilot.goal.thing : null),
    other: pilot.goal?.kind === 'animal' ? pilot.goal.thing : null,
  });
  input.center(view.ahead.x, view.ahead.y);
  if (state.mode === 'play') g.rules.display(dt);

  while (audio.kicks.length && audio.kicks[0] <= audio.now) {
    audio.kicks.shift();
    shared.uBeat.value = prefs.calm ? 0 : 1;
  }
  shared.uBeat.value *= exp(-dt * 6);
  audio.speed(state.mode === 'title' ? 0 : flight.speed);
  g.ambience.update(dt, state.mode);
}

const draw = () =>
  drawPicture({
    clouds: g.world.clouds,
    rush: state.mode === 'play' && !prefs.calm ? clamp(g.flight.fast * 0.5 + g.flight.boost * 0.5) : 0,
    crisp: crispness(),
  });

/** Pausing does not wait for the next frame: right in the press the save file may be written, wherever the browser allows it only then */
const pauseNow = () => state.mode === 'play' && !busy && taps();
addEventListener('keydown', (e) => (e.code === 'KeyP' || e.code === 'Escape') && pauseNow());
addEventListener('click', (e) => e.target.closest?.('[data-tap="pause"]') && pauseNow());

let last = 0;
function frame(time) {
  requestAnimationFrame(frame);
  const ms = time - last;
  last = time;
  if (busy || lost || !g) return;
  if (state.mode === 'paused') return taps();
  keepPace(ms);
  tick(min(ms / 1000, 0.05));
  draw();
  frameDrawn();
}

// ---------- the page ----------

let sizing = 0;
addEventListener('resize', () => {
  clearTimeout(sizing);
  sizing = setTimeout(() => {
    if (!g || lost) return;
    resize();
    if (!busy) draw();
  }, 90);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (state.mode === 'play') pause(true);
    else audio.sleep();
  } else if (state.mode === 'title' || state.mode === 'finale') audio.start();
});
addEventListener('pagehide', () => state.mode === 'play' && saveVoyage());
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  lost = true;
  saveVoyage();
  audio.sleep();
  menus.show('lost');
});

(async () => {
  try {
    const before = lastVoyage();
    state.species = before && isFriend(before.species) ? before.species : 'humpback';
    await load(before?.voyage ?? 'cetus', before?.seed ?? 1);
    menus.show('title');
    canvas.classList.add('on');
    requestAnimationFrame((time) => {
      last = time;
      frame(time);
    });
  } catch (error) {
    console.error(error);
    menus.show('lost');
  }
})();

// on its own page the game can be installed and played offline
if (!__TEST__ && self === top && location.protocol === 'https:') navigator.serviceWorker?.register('sw.js').catch(() => {});

if (__TEST__)
  Object.assign(globalThis, {
    game: {
      get parts() {
        return g;
      },
      get player() {
        return player;
      },
      /** resolves when everything that gets ready behind the title is there */
      get complete() {
        return backstage;
      },
      state,
      logbook,
      input,
      hud,
      menus,
      effects,
      audio,
      camera,
      renderer,
      shared,
      tick,
      draw,
      start,
      setAuto,
      swimAs,
      pause,
      finale,
      goOn,
      leave,
      hold(on) {
        busy = on;
      },
    },
  });
