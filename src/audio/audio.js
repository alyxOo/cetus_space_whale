// All sound of the game behind one object. Every call is safe at any time: before the first click, while paused, and where there is no sound at all.
import { prefs } from '../core/store.js';
import { device } from '../render/stage.js';
import { createEngine } from './engine.js';
import { createMusic } from './music.js';
import { createSounds } from './sounds.js';
import { createVoices } from './voices.js';

/** the parts of the sound as the player knows them, and their names on the desk in engine.js */
const PARTS = { all: 'all', music: 'music', animals: 'voices', sounds: 'effects' };
const LOOK_AHEAD = 0.22; // seconds of music planned in advance
const BEAT = 40; // milliseconds between two looks at the clock

let context = null;
let engine = null;
let music = null;
let voices = null;
let sounds = null;
let wanted = false; // sound should be running
let lastTick = 0;
// what the game asked for, kept so that it can be asked for before the first click. singer: the species and the seed of the animal that will call first
const wish = { piece: 'cetus', seed: 1, layers: 0, mood: 'drift', muted: !prefs.sound, singer: null, inCloud: false, inSea: false };

const tick = () => {
  if (context?.state !== 'running') return;
  const now = context.currentTime;
  music.schedule(now + LOOK_AHEAD);
  voices.tick();
  sounds.tick();
  engine.tick(Math.min(0.2, now - lastTick));
  lastTick = now;
};
const startMusic = () => {
  music = createMusic(engine, wish.piece, { seed: wish.seed });
  music.layers(wish.layers, true);
  music.mood(wish.mood);
  engine.setEcho(music.sixteenth * 3);
};
/** Hands a volume over to the desk. Half of the way on the fader sounds about half as loud */
const setVolume = (part, seconds) => {
  const share = part === 'all' && wish.muted ? 0 : prefs.volumes[part];
  engine?.setVolume(PARTS[part], share * share, seconds);
};
/** Everything sounds dull until you have left the sea and the cloud. Not so in the farewell, whose picture may be taken from among the stars while you still dive */
const muffle = () => engine?.muffle(wish.mood !== 'finale' && (wish.inSea || wish.inCloud), wish.inSea);
const build = () => {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return false;
  context = new Context({ latencyHint: 'interactive' });
  engine = createEngine(context, { light: device.tier === 'low' });
  for (const part of Object.keys(PARTS)) setVolume(part, 0.02);
  startMusic();
  voices = createVoices(engine);
  voices.setSea(seaOf(wish));
  if (wish.singer) voices.prepare(...wish.singer);
  sounds = createSounds(engine, () => music);
  setInterval(tick, BEAT);
  return true;
};
const seaOf = ({ piece, seed }) => ({ cetus: 0, solar: 2 })[piece] ?? 3 + (seed % 97);
const wake = () => context.resume().catch(() => {});
const wakeAgain = () => {
  if (wanted && context && context.state !== 'running') wake();
};
// phones stop the sound for calls and other apps, the next touch brings it back
for (const event of ['pointerdown', 'keydown', 'touchend']) globalThis.addEventListener?.(event, wakeAgain, { passive: true });

/** passes a call on once there is sound */
const forward =
  (part, name) =>
  (...values) =>
    part()?.[name](...values);
const voice = (name) => forward(() => voices, name);
const sound = (name) => forward(() => sounds, name);
/** For what is heard once. A sound card that is asleep does not get it, or it would play everything from that time in one moment when it wakes */
const once = (name) => forward(() => (audio.running ? sounds : null), name);
const silence = [];

export const audio = {
  /** Call this from a click, a touch or a key: browsers allow sound only then. Also wakes it after sleep() */
  start() {
    wanted = true;
    try {
      // it is told in any case: right after sleep() some browsers still say that it runs
      if (context || build()) wake();
    } catch (problem) {
      console.warn('no sound', problem);
      context = null;
    }
  },
  /** holds everything, for the pause menu and hidden tabs */
  sleep() {
    wanted = false;
    context?.suspend().catch(() => {});
  },
  /** true: silent */
  mute(silent) {
    wish.muted = silent;
    setVolume('all');
  },
  /** prefs.volumes has changed. part: all, music, animals or sounds */
  follow: (part) => setVolume(part),
  get running() {
    return context?.state === 'running';
  },
  /** seconds on the clock of the sound card */
  get now() {
    return context?.currentTime ?? 0;
  },
  /** times of the coming kick drums, on the same clock. Take them out as they pass */
  get kicks() {
    return music?.kicks ?? silence;
  },

  /* ---------- music ---------- */
  /** cetus, solar or endless, for every voyage that begins. The music goes on if it is the same one again. seed: which endless sky */
  piece(id, seed = 1) {
    const isSame = wish.piece === id && wish.seed === seed;
    Object.assign(wish, { piece: id, seed });
    voices?.setSea(seaOf(wish));
    if (isSame || !music) return;
    music.stop();
    startMusic();
  },
  /** how many worlds are awake: each of the first six brings another player. now: without a fade */
  layers(count, now) {
    wish.layers = count;
    music?.layers(count, now);
  },
  /** drift, travel, near (close to a world) or finale */
  mood(name) {
    wish.mood = name;
    music?.mood(name);
    muffle();
  },

  /* ---------- where you are ---------- */
  inCloud(inside) {
    wish.inCloud = inside;
    muffle();
  },
  inSea(inside) {
    wish.inSea = inside;
    muffle();
  },
  sea: sound('sea'),
  speed(v) {
    sounds?.speed(v);
    music?.drive(Math.log(Math.max(v, 60) / 60) / 4);
  },
  near: sound('near'),

  /* ---------- animals, see voices.js for the options ---------- */
  /** returns how many seconds it sounds, 0 without sound and while the sound card is asleep */
  voice: (species, kind, options) => (audio.running ? voices.voice(species, kind, options) : 0),
  prepare(species, seed) {
    wish.singer = [species, seed];
    voices?.prepare(species, seed);
  },
  hush: voice('hush'),
  singStart: voice('singStart'),
  singMove: voice('singMove'),
  singStop: voice('singStop'),

  /* ---------- everything else, see sounds/ ---------- */
  gulp: once('gulp'),
  strain: once('strain'),
  snap: once('snap'),
  suck: once('suck'),
  filterRush: sound('filterRush'),
  blow: once('blow'),
  splash: once('splash'),
  plunge: once('plunge'),
  breach: once('breach'),
  thunder: once('thunder'),
  roll: once('roll'),
  bump: once('bump'),
  gate: once('gate'),
  awake: once('awake'),
  friend: once('friend'),
  discover: once('discover'),
  comet: once('comet'),
  pulsar: once('pulsar'),
  chimes: once('chimes'),
  rumble: once('rumble'),
  eruption: once('eruption'),
  lift: once('lift'),
  flare: once('flare'),
  scrape: sound('scrape'),
  land: once('land'),
  crack: once('crack'),
  shatter: once('shatter'),
  farAnswer: once('farAnswer'),
};
