// Everything that can be heard, on a sound card made of cardboard: nothing may break, no number may be missing, and nothing may go on for ever.
// The sound card refuses what a browser refuses, so a wrong number fails right where it is used.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mock, test } from 'node:test';
import { paintSound } from '../src/audio/calls.js';
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { MOODS } from '../src/audio/music/moods.js';
import { PIECES } from '../src/audio/music/pieces.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { FLIGHT } from '../src/config.js';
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
const PLACES = ['blackhole', 'wind', 'ice', 'star', 'pulsar', 'geyser', 'volcano', 'whirl', 'sparks'];
/** everything the game asks audio.js for, once. Whatever is new in audio.js needs a line here */
const REQUESTS = {
  piece: ['solar', 3],
  layers: [4],
  mood: ['travel'],
  inCloud: [true],
  inSea: [true],
  sea: [0.5],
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
  blow: ['humpback', { distance: 20, pan: 0.5, strength: 0.8 }],
  splash: [0.45, false],
  plunge: [0.7, 0.19],
  breach: [1, 1.4],
  roll: [],
  bump: [],
  gate: [3],
  awake: [5],
  friend: [],
  discover: [],
  comet: [0.4],
  rumble: [1, 0],
  eruption: ['volcano', 1, 0],
  lift: [],
  pulsar: [0.7],
  chimes: [[{ rings: 'glass', wait: 0.4, size: 0.5, distance: 80, pan: 0.3, strength: 1 }]],
};

const between = (value, low, high, what) => assert.ok(value >= low && value <= high, `${what}: ${value}, expected ${low} to ${high}`);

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
  let sounds = null;
  listenTo('effects', () => {
    sounds = createSounds(engine, () => music); // the wind and the water in your mouth run from now on, and wait until somebody opens them
    for (const [name, options] of Object.entries(REQUESTS)) if (name in sounds && name !== 'blow') sounds[name](...options);
    for (const place of PLACES) sounds.near(place, 1, 0);
    sounds.blow('orca');
  });
  const voices = createVoices(engine);
  listenTo('voices', () => {
    for (const species of SPECIES_IDS) voices.voice(species, 'call', { distance: 60 });
    sounds.blow('orca', { distance: 60 });
    voices.singStart('orca', 3);
    voices.singMove(0.4, 1);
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
  /** clear: all of it finds a way past the gas, dull: nothing does */
  const listenTo = (play) => {
    const before = card.sources.length;
    play();
    // some waves are not heard themselves, they only make others tremble
    const played = card.sources.slice(before).filter((source) => card.isHeard(source));
    assert.ok(played.length > 0, String(play));
    const clear = played.filter((source) => card.isHeard(source, dull)).length;
    return clear === played.length ? 'clear' : clear ? 'both' : 'dull';
  };
  for (const species of SPECIES_IDS) {
    const sayings = {
      [`the call of the ${species} that you are`]: [() => voices.voice(species, 'call'), 'clear'],
      [`your song as ${species}`]: [() => voices.singStart(species, 1), 'clear'],
      [`the call of another ${species}`]: [() => voices.voice(species, 'call', { distance: 60 }), 'dull'],
    };
    for (const [what, [play, how]] of Object.entries(sayings)) assert.equal(listenTo(play), how, what);
  }
  for (const name of ['gulp', 'strain', 'snap', 'suck', 'splash', 'roll', 'bump'])
    assert.equal(
      listenTo(() => sounds[name]()),
      'clear',
      name,
    );
  for (const place of PLACES)
    assert.equal(
      listenTo(() => sounds.near(place, 1)),
      'dull',
      place,
    );
  assert.equal(
    listenTo(() => sounds.blow('orca')),
    'clear',
  );
  assert.equal(
    listenTo(() => sounds.blow('orca', { distance: 60 })),
    'dull',
  );
  assert.equal(
    listenTo(() => music.schedule(8)),
    'dull',
  );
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

test('a place that hums is built once and only when you come near, and it falls silent when you leave', () => {
  const { card, sounds, sounding, wait } = createDesk();
  for (const place of PLACES) sounds.near(place, 0.01);
  assert.equal(sounding(), 0);
  for (const place of PLACES) {
    const before = sounding();
    sounds.near(place, 1, 0.3);
    const after = sounding();
    assert.ok(after > before, `${place} is silent`);
    const hum = card.sources.slice(before - after);
    const isHeard = () => {
      const closed = new Set(card.gains.filter(({ gain }) => gain.goalAt(card.currentTime) === 0));
      return hum.some((source) => card.isHeard(source, closed));
    };
    wait(0.2);
    assert.ok(isHeard(), `${place} is silent although you are there`);
    wait(2);
    assert.ok(!isHeard(), `${place} hums on although you have left`);
    sounds.near(place, 0.5, -1);
    wait(0.2);
    assert.ok(isHeard(), `${place} is silent when you come back`);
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

test('a singer is heard from where it is by now, not from where its phrase began', () => {
  const { card, voices, wait } = createDesk();
  const side = () => Math.sign(card.panners.at(-1).pan.goal);
  let pan = -0.8;
  voices.voice('humpback', 'song', { seed: 3, distance: 200, pan, place: () => ({ distance: 200, pan }) });
  wait(0.3);
  assert.equal(side(), -1, 'on the left');
  pan = 0.8; // you turn round
  wait(6);
  assert.equal(side(), 1, 'on the right');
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

test('a song that goes on where it stopped is heard at once', () => {
  const { card, voices, wait } = createDesk();
  for (const species of SPECIES_IDS)
    for (let again = 0; again < 4; again++) {
      const before = card.sources.length;
      voices.singStart(species, 4);
      const begins = Math.min(...card.sources.slice(before).map((source) => source.from));
      between(begins - card.currentTime, 0, 0.02, `${species}, seconds until it is heard`);
      for (let t = 0; t < 1; t += 0.04) {
        voices.singMove(0, 0);
        wait(0.04);
      }
      voices.singStop();
      wait(2);
      card.sounding(); // counts out what is over
    }
});

/** these go on or are only planned, everything else is heard once */
const GOES_ON = [
  'piece',
  'layers',
  'mood',
  'inCloud',
  'inSea',
  'sea',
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

test('what plants answer to a song fits the chord that sounds, comes on the beat and fades with the distance', () => {
  const bases = { glass: 523, wood: 262, bowl: 196, crystal: 1047, metal: 523 };
  const loud = {};
  for (const [rings, base] of Object.entries(bases)) {
    const card = createSoundCard();
    const engine = createEngine(card);
    const music = createMusic(engine, 'solar', { seed: 3 });
    const sounds = createSounds(engine, () => music);
    for (let t = 0; t < 9; t += 0.1) music.schedule((card.currentTime = t) + 0.22);
    const chord = music.chord().map((note) => note % 12);
    for (const size of [0, 0.4, 1])
      for (const distance of [10, 200, 480]) {
        const [sources, gains] = [card.sources.length, card.gains.length];
        const answer = { rings, wait: 0.7, size, distance, pan: -0.4, strength: 1 };
        sounds.chimes([answer]);
        const [source] = card.sources.slice(sources);
        assert.ok(source, `${rings} at ${distance} units cannot be heard`);
        const note = 69 + 12 * Math.log2((source.playbackRate.goal * base) / 440);
        // the bodies are painted at the pitch of a note, rounded to one Hz
        assert.ok(Math.abs(note - Math.round(note)) < 0.06, `${rings} plays between two notes: ${note.toFixed(2)}`);
        assert.ok(chord.includes(Math.round(note) % 12), `${rings} plays ${Math.round(note)}, and the chord is ${music.chord()}`);
        const late = source.from - (card.currentTime + 0.7 + distance / FLIGHT.soundSpeed);
        assert.ok(late > -1e-6 && late < music.sixteenth + 1e-6, `${rings} comes ${late.toFixed(3)} seconds after the song`);
        const steps = (source.from - music.onBeat(0)) / music.sixteenth;
        assert.ok(Math.abs(steps - Math.round(steps)) < 1e-6, 'between two beats');
        loud[`${rings} ${size} ${distance}`] = card.gains[gains].gain.goal;
      }
    assert.ok(loud[`${rings} 0.4 10`] > 2 * loud[`${rings} 0.4 200`] && loud[`${rings} 0.4 200`] > loud[`${rings} 0.4 480`], rings);
  }
  // your own voice begins at 0.5, see voices/singing.js
  assert.ok(Math.max(...Object.values(loud)) < 0.25, `${Math.max(...Object.values(loud))} is louder than an echo`);
});

test('however many plants answer, a phone can take it, and in the end it is quiet again', () => {
  const { sounds, sounding, wait } = createDesk({ light: true });
  for (let i = 0; i < 12; i++) {
    const answers = Array.from({ length: 14 }, (_, k) => {
      const rings = ['glass', 'wood', 'bowl', 'crystal', 'metal'][k % 5];
      return { rings, wait: 0.2 * k, size: k / 14, distance: 30 * k, pan: 0, strength: 1 };
    });
    sounds.chimes(answers);
    wait(1.1);
    assert.ok(sounding() <= 24, `${sounding()} at once`); // twelve seats, and those that make room fade for a moment
  }
  wait(12);
  assert.equal(sounding(), 0);
});

test('the breath of a calf is shorter than that of its mother', () => {
  const lasts = (options) => {
    const { sounds, sounding, wait } = createDesk();
    sounds.blow('humpback', options);
    let seconds = 0;
    for (; sounding() > 0 && seconds < 9; seconds += 0.05) wait(0.05);
    return seconds;
  };
  assert.ok(lasts({ size: 0.33 }) < 0.65 * lasts({}), `${lasts({ size: 0.33 })} against ${lasts({})} seconds`);
});
