// Everything that can be heard, on a sound card made of cardboard: nothing may break, no number may be missing, and nothing may go on for ever.
// The sound card refuses what a browser refuses, so a wrong number fails right where it is used.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mock, test } from 'node:test';
import { paintSound } from '../src/audio/calls.js';
import { whistleOf } from '../src/audio/calls/dolphin.js';
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { MOODS } from '../src/audio/music/moods.js';
import { PIECES } from '../src/audio/music/pieces.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { familyOf, SPECIES_IDS } from '../src/data/species.js';
import { createSoundCard } from './soundcard.mjs';

// the one thing that audio.js wants from the picture: how strong the machine is
registerHooks({
  load: (url, context, next) =>
    url.endsWith('/src/render/stage.js')
      ? { format: 'module', source: "export const device = { tier: 'mid' };", shortCircuit: true }
      : next(url, context),
});

mock.timers.enable({ apis: ['setTimeout', 'setInterval'] }); // nothing here takes real time, wait() moves all clocks

const KINDS = ['call', 'answer', 'song', 'click', 'buzz', 'whisper'];
const PLACES = ['blackhole', 'wind', 'ice', 'star', 'pulsar'];

/** the strongest pitch of a sound between low and high, from a slow but simple Fourier sum */
function strongest({ samples, rate }, low, high, step) {
  let best = 0;
  let where = 0;
  for (let f = low; f <= high; f += step) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < samples.length; i++) {
      re += samples[i] * Math.cos((2 * Math.PI * f * i) / rate);
      im += samples[i] * Math.sin((2 * Math.PI * f * i) / rate);
    }
    const power = re * re + im * im;
    if (power > best) [best, where] = [power, f];
  }
  return where;
}
const between = (value, low, high, what) => assert.ok(value >= low && value <= high, `${what}: ${value}, expected ${low} to ${high}`);

test('every call of every animal is clean, the same each time, and no two animals sound alike', () => {
  for (const species of SPECIES_IDS)
    for (const kind of KINDS) {
      const name = `${species} ${kind}`;
      const adults = [1, 2, 3].map((seed) => paintSound(species, kind, { seed, turn: seed }));
      for (const { samples, seconds } of [...adults, paintSound(species, kind, { seed: 9, calf: true })]) {
        const sum = samples.reduce((a, b) => a + b);
        const peak = samples.reduce((a, b) => Math.max(a, Math.abs(b)));
        assert.ok(Number.isFinite(sum), `${name}: broken numbers`);
        between(peak, 0.02, 0.981, `${name}, peak`);
        between(sum / samples.length, -0.01, 0.01, `${name}, offset`);
        between(seconds, 0.2, 7, `${name}, seconds`);
      }
      const [first, second] = adults.map((sound) => sound.samples);
      assert.deepEqual(paintSound(species, kind, { seed: 1, turn: 1 }).samples, first, `${name}: another sound the second time`);
      assert.ok(
        second.some((x, i) => Math.abs(x - (first[i] ?? 0)) > 0.01),
        `${name}: two animals sound the same`,
      );
    }
});

test('the calls are what studies of the real animals measured', () => {
  const wop = paintSound('humpback', 'call', { seed: 4 });
  between(strongest(wop, 40, 900, 4), 80, 170, 'wop, strongest pitch');
  between(wop.seconds, 0.9, 1.3, 'wop, seconds');
  for (const seed of [1, 5, 9]) between(whistleOf(seed).pitch(0.5), 3500, 13500, 'signature whistle');
});

/** when the clicks of a coda come, as shares of its length */
function rhythmOf({ samples, rate }) {
  const times = [];
  samples.forEach((x, i) => Math.abs(x) > 0.3 && i / rate - (times.at(-1) ?? -1) > 0.06 && times.push(i / rate));
  return times.map((t) => (t - times[0]) / (times.at(-1) - times[0]));
}
test('a family of sperm whales shares one coda, and whoever answers repeats that of the other', () => {
  const isAlike = (a, b) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 0.04);
  const callOf = (seed, pod, turn = 0) => rhythmOf(paintSound('spermwhale', 'call', { seed, pod, turn }));
  const codas = Array.from({ length: 7 }, (_, pod) => callOf(1, pod));
  codas.forEach((coda, pod) => {
    for (const seed of [2, 30, 171, 4000])
      assert.ok(isAlike(callOf(seed, pod, seed % 5), coda), `family ${pod}: ${seed} has a coda of its own`);
  });
  assert.ok(new Set(codas.map((coda) => coda.map((x) => x.toFixed(1)).join())).size > 1, 'all families have the same one');
  const [me, stranger] = [171, 30];
  const other = codas.findIndex((coda) => !isAlike(coda, callOf(me)));
  const answer = rhythmOf(paintSound('spermwhale', 'answer', { seed: stranger, pod: other, to: me }));
  assert.ok(isAlike(answer, callOf(me)) && !isAlike(answer, codas[other]), 'it answers with something else');
});

test('an hour of every piece: the kicks come in order, and never more notes at once than a phone can take', () => {
  for (const id of Object.keys(PIECES)) {
    const card = createSoundCard();
    const music = createMusic(createEngine(card), id, { seed: 5 });
    const moods = [...Object.keys(MOODS), 'travel']; // most of a voyage is travelling
    let most = 0;
    let last = -1;
    let kicks = 0;
    for (let minute = 0; minute < 60; minute++) {
      music.mood(moods[minute % moods.length]);
      music.layers(Math.min(6, minute >> 1));
      if (minute % 4 === 0) music.motif(minute);
      for (let t = 0; t < 60; t += 0.2) {
        card.currentTime = minute * 60 + t;
        music.schedule(card.currentTime + 0.22);
        while (music.kicks[0] <= card.currentTime) {
          const kick = music.kicks.shift();
          assert.ok(kick > last, `${id}: a kick at ${kick} after one at ${last}`);
          last = kick;
          kicks++;
        }
        most = Math.max(most, card.sounding());
      }
    }
    console.log(`  ${id}: ${kicks} kicks, at most ${most} oscillators and noises at once`);
    assert.ok(kicks > 1500, `${id}: only ${kicks} kicks`);
    assert.ok(most < 170, `${id}: ${most} notes at once`);
    music.stop();
    card.currentTime += 12;
    assert.equal(card.sounding(), 0, `${id} goes on after its end`);
  }
});

/** a sound desk with its clock in our hands. sounding(): how much more is heard than in silence */
function createDesk({ light = false } = {}) {
  const card = createSoundCard();
  const engine = createEngine(card, { light });
  const music = createMusic(engine, 'cetus');
  const sounds = createSounds(engine, () => music);
  const voices = createVoices(engine);
  const silence = card.sounding();
  return {
    card,
    sounds,
    voices,
    sounding: () => card.sounding() - silence,
    wait(seconds) {
      for (let t = 0; t < seconds; t += 0.04) {
        card.currentTime += 0.04;
        mock.timers.tick(40);
        voices.tick();
        sounds.tick();
        engine.tick(0.04);
      }
    },
  };
}

test('music, animals and all other sounds have a fader each, and no sound finds a way round it', () => {
  const card = createSoundCard();
  const engine = createEngine(card);
  /** the nodes that let nothing through */
  const closedOnes = () => new Set(card.gains.filter((node) => node.gain.goal === 0));
  const played = {};
  const listenTo = (part, play) => {
    const before = card.sources.length;
    play();
    played[part] = card.sources.slice(before);
    assert.ok(played[part].length > 0, part);
  };
  const music = createMusic(engine, 'cetus');
  listenTo('music', () => {
    music.layers(6, true);
    for (let t = 0; t < 8; t += 0.2) music.schedule((card.currentTime = t) + 0.22);
  });
  const sounds = createSounds(engine, () => music);
  listenTo('effects', () => {
    for (const name of ['gulp', 'snap', 'suck', 'roll', 'bump', 'discover']) sounds[name]();
    sounds.gate(3);
    sounds.splash(1, true);
    sounds.blow('orca');
    for (const place of PLACES) sounds.near(place, 1, 0);
  });
  const voices = createVoices(engine);
  listenTo('voices', () => {
    for (const species of SPECIES_IDS) voices.voice(species, 'call', { distance: 60 });
    sounds.blow('orca', { distance: 60 });
  });
  for (const off of ['music', 'voices', 'effects', 'all']) {
    const before = closedOnes(); // sounds that are over have closed theirs already
    engine.setVolume(off, 0);
    const closed = closedOnes().difference(before);
    for (const [part, list] of Object.entries(played)) {
      const heard = list.filter((source) => card.isHeard(source, closed)).length;
      if (off === part || off === 'all') assert.equal(heard, 0, `${part} is heard although ${off} is silent`);
      else assert.ok(heard > 0, `${part} falls silent together with ${off}`);
    }
    engine.setVolume(off, 1);
  }
});

test('inside a cloud of gas everything sounds dull, only what you do yourself stays clear', () => {
  const card = createSoundCard();
  const engine = createEngine(card);
  const open = card.filters.map((node) => node.frequency.goal);
  engine.muffle(true);
  const dull = new Set(card.filters.filter((node, i) => node.frequency.goal !== open[i]));
  assert.equal(dull.size, 1);
  const music = createMusic(engine, 'cetus');
  const sounds = createSounds(engine, () => music);
  const voices = createVoices(engine);
  const isClear = (play) => {
    const before = card.sources.length;
    play();
    // some waves are not heard themselves, they only make others tremble
    const played = card.sources.slice(before).filter((source) => card.isHeard(source));
    assert.ok(played.length > 0, String(play));
    return played.every((source) => card.isHeard(source, dull));
  };
  for (const species of SPECIES_IDS) {
    assert.ok(
      isClear(() => voices.voice(species, 'call')),
      `the call of the ${species} that you are`,
    );
    assert.ok(
      isClear(() => voices.singStart(species, 1)),
      `your song as ${species}`,
    );
    assert.ok(!isClear(() => voices.voice(species, 'call', { distance: 60 })), `the call of another ${species}`);
  }
  assert.ok(isClear(() => sounds.blow('orca')));
  assert.ok(!isClear(() => sounds.blow('orca', { distance: 60 })));
});

test('every sound ends by itself', () => {
  const { sounds, sounding, wait } = createDesk();
  const list = [
    ...SPECIES_IDS.flatMap((id) => ['gulp', 'strain', 'snap', 'blow'].map((name) => [name, id])),
    ...SPECIES_IDS.map((id) => ['blow', id, { distance: 300, pan: -1, strength: 0.7 }]),
    ['suck'],
    ['splash', 1, true],
    ['splash', 0.2, false],
    ['roll'],
    ['bump'],
    ...[1, 2, 9].map((row) => ['gate', row]),
    ...[0, 7, 40].map((index) => ['awake', index]),
    ['friend'],
    ['discover'],
    ['comet', -0.8],
    ['pulsar', 0],
    ['pulsar', 1],
    ['speed', 0],
    ['speed', 9000],
    ['filterRush', 0],
    ['filterRush', 1],
  ];
  for (const [name, ...options] of list) {
    sounds[name](...options);
    wait(8);
    assert.equal(sounding(), 0, `${name} ${options.join()} is still heard after 8 seconds`);
  }
  for (let i = 0; i < 40; i++) {
    sounds.blip();
    wait(0.06);
  }
  wait(3);
  assert.equal(sounding(), 0, 'krill is still heard');
});

test('the wind and the water in your mouth stop when nobody asks for them any more: another animal, another voyage, the title', () => {
  const card = createSoundCard();
  const engine = createEngine(card);
  const music = createMusic(engine, 'cetus');
  const sounds = createSounds(engine, () => music);
  const open = () => card.gains.filter(({ gain }) => gain.goalAt(card.currentTime) > 0).length;
  const silence = open();
  for (let frame = 0; frame < 120; frame++) {
    sounds.speed(2000);
    sounds.filterRush(1);
    assert.equal(open(), silence + 2, 'both are heard as long as somebody asks');
    card.currentTime += 1 / 30;
  }
  card.currentTime += 0.5;
  assert.equal(open(), silence, 'and then they stop');
});

test('a place that hums is built once, and only when you come near', () => {
  const { sounds, sounding, wait } = createDesk();
  for (const place of PLACES) sounds.near(place, 0.01);
  assert.equal(sounding(), 0);
  for (const place of PLACES) {
    const before = sounding();
    sounds.near(place, 1, 0.3);
    const after = sounding();
    assert.ok(after > before, `${place} is silent`);
    wait(2);
    sounds.near(place, 0.5, -1);
    assert.equal(sounding(), after, `${place} was built twice`);
  }
});

test('every voice ends, and never more of them at once than the machine can take', () => {
  for (const [light, most] of [
    [false, 22],
    [true, 10],
  ]) {
    const { voices, sounding, wait } = createDesk({ light });
    for (const species of SPECIES_IDS)
      for (const kind of KINDS)
        for (const [i, distance] of [0, 90, 2500].entries()) {
          const seconds = voices.voice(species, kind, {
            seed: 3 + i,
            distance,
            pan: i - 1,
            to: 9,
            pod: i || undefined,
            calf: i === 1,
            wait: i / 2,
          });
          assert.ok(seconds > 0.1 && seconds < 20, `${species} ${kind}: ${seconds} seconds`);
        }
    wait(0.2); // whoever has to go is given a moment to fade
    between(sounding(), most / 2, most, 'voices at once');
    wait(60);
    assert.equal(sounding(), 0, 'somebody is still heard a minute later');
  }
});

test('an orca answers with the call that it has just heard, in the dialect of the caller and with its own voice', () => {
  const { card, voices } = createDesk();
  const you = 70;
  const lastHeard = () => card.sources.at(-1).buffer.getChannelData(0);
  for (let k = 0; k < 4; k++) voices.voice('orca', 'call', { seed: you });
  voices.voice('orca', 'click', { seed: you }); // it is still the fourth call that counts
  voices.voice('orca', 'answer', { seed: 500, pod: 1, to: you, distance: 50 });
  // the same one could make this call itself if it belonged to your family: 500 + 3 and 70 + 3 pick the same of five
  const call = paintSound('orca', 'call', { seed: 500, pod: familyOf(you), turn: 3 });
  assert.deepEqual(paintSound('orca', 'answer', { seed: 500, pod: 1, to: you, heard: 3, turn: 2 }).samples, call.samples);
  assert.deepEqual(lastHeard(), paintSound('orca', 'answer', { seed: 500, pod: 1, to: you, heard: 3 }).samples);
});

test('a singer of the last voyage does not sing on in the next one', () => {
  const { voices, sounding, wait } = createDesk();
  voices.voice('humpback', 'song', { seed: 3 });
  wait(1);
  assert.ok(sounding() > 0);
  voices.setSea(2);
  wait(3); // the word that it was singing
  for (let i = 0; i < 20; i++) {
    assert.equal(sounding(), 0);
    wait(0.3);
  }
});

test('the player can sing as everybody, and falls silent again', () => {
  const { voices, sounding, wait } = createDesk();
  for (const species of SPECIES_IDS) {
    voices.prepare(species, 4);
    wait(0.3);
    voices.singMove(1, 1); // not singing yet
    assert.equal(sounding(), 0);
    voices.singStart(species, 4);
    for (let t = 0; t < 9; t += 0.04) {
      voices.singMove(Math.sin(t * 2) * 1.5, t > 4 ? 1 : 0);
      wait(0.04);
      assert.ok(sounding() > 0, `the ${species} is silent after ${t} seconds`);
    }
    voices.singStart(species, 5); // another song at once
    voices.singStop();
    voices.singStop();
    wait(2);
    assert.equal(sounding(), 0, `the ${species} sings on`);
  }
});

/** everything the game asks audio.js for, once. Whatever is new in audio.js needs a line here */
const REQUESTS = {
  piece: ['solar', 3],
  layers: [4],
  mood: ['travel'],
  motif: [2],
  inCloud: [true],
  speed: [400],
  near: ['star', 0.6, 0.2],
  voice: ['orca', 'song', { seed: 3, distance: 40 }],
  prepare: ['orca', 3],
  singStart: ['orca', 3],
  singMove: [0.4, 1],
  singStop: [],
  gulp: ['bluewhale'],
  strain: ['bluewhale'],
  snap: ['dolphin'],
  suck: [],
  filterRush: [0.5],
  blip: [],
  blow: ['humpback', { distance: 20, pan: 0.5, strength: 0.8 }],
  splash: [0.45, false],
  roll: [],
  bump: [],
  gate: [3],
  awake: [5],
  friend: [],
  discover: [],
  comet: [0.4],
  pulsar: [0.7],
};

/** these go on or are only planned, everything else is heard once */
const GOES_ON = [
  'piece',
  'layers',
  'mood',
  'motif',
  'inCloud',
  'speed',
  'near',
  'prepare',
  'singStart',
  'singMove',
  'singStop',
  'filterRush',
];

test('audio.js takes everything at any time: before the first click, while it plays, while it sleeps, and without any sound', async (t) => {
  const warnings = t.mock.method(console, 'warn', () => {});
  let card = null;
  globalThis.window = /** @type {any} */ ({});
  const { audio } = await import('../src/audio/audio.js');
  const askForEverything = () => Object.entries(REQUESTS).forEach(([name, options]) => audio[name](...options));
  const wait = (seconds) => {
    for (let s = 0; s < seconds; s += 0.04) {
      if (card.state === 'running') card.currentTime += 0.04;
      mock.timers.tick(40);
    }
  };
  const functions = Object.keys(audio).filter((name) => typeof Object.getOwnPropertyDescriptor(audio, name).value === 'function');
  assert.deepEqual(functions.filter((name) => !['start', 'sleep', 'mute', 'follow'].includes(name)).sort(), Object.keys(REQUESTS).sort());

  audio.start(); // a browser without sound
  askForEverything();
  assert.equal(audio.voice('orca', 'call'), 0);
  assert.deepEqual([audio.running, audio.now, audio.kicks.length], [false, 0, 0]);

  window.AudioContext = /** @type {any} */ (
    function AudioContext() {
      return (card = createSoundCard());
    }
  );
  audio.start();
  assert.ok(audio.running);
  for (let round = 0; round < 3; round++) {
    askForEverything();
    wait(3);
  }
  assert.ok(audio.kicks.length > 0, 'no drums');
  for (const part of ['all', 'music', 'animals', 'sounds']) audio.follow(part);
  audio.mute(true);
  audio.sleep();
  const asleep = card.sounding();
  for (const [name, options] of Object.entries(REQUESTS)) if (!GOES_ON.includes(name)) audio[name](...options);
  assert.equal(card.sounding(), asleep, 'what is asked for now would be heard all at once when the sound card wakes');
  askForEverything();
  wait(3);
  audio.start();
  audio.mute(false);
  assert.ok(audio.running);
  assert.equal(warnings.mock.callCount(), 0, 'something broke at the start');

  // a very short pause, with a sound card that takes a moment for everything, as in some browsers
  const { suspend, resume } = card;
  Object.assign(card, { suspend: async () => setTimeout(suspend, 20), resume: async () => setTimeout(resume, 20) });
  audio.sleep();
  audio.start();
  mock.timers.tick(100);
  assert.ok(audio.running, 'silent after a short pause');
  Object.assign(card, { suspend, resume });

  // some sounds never stop: the wind of your speed, the water in your mouth, the hum of the star, the chorus of the band. Another voyage adds none
  const left = card.endless();
  for (const id of ['cetus', 'endless', 'solar']) {
    audio.piece(id, 7);
    askForEverything();
    wait(5);
  }
  assert.equal(card.endless(), left, 'something goes on for ever');
});
