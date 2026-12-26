// What is heard from the ground of a world: whoever slides over it, lands on it or breaks through its ice, the splash of others, and the plants that answer a song.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import './bodies.mjs'; // the voices of the animals want to know where the camera is, and get one of cardboard
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { createShelf } from '../src/audio/sounds/shelf.js';
import { FLIGHT } from '../src/config.js';
import { createDesk } from './desk.mjs';
import { createSoundCard } from './soundcard.mjs';

const { createVoices } = await import('../src/life/life/voices.js');
const { createEcho } = await import('../src/world/echo.js');
const nothing = new Proxy({}, { get: () => () => {} });
const dice = Object.assign(() => 0.5, { span: (least) => least });

const GROUNDS = ['sand', 'dust', 'ash', 'earth', 'salt', 'snow', 'leaves', 'ice', 'crystal', 'metal', 'water', 'gas', 'fire'];

test('whoever slides over a ground is heard as long as it slides, each ground in its own way, and a purr when it rolls about', () => {
  const { card, sounds, sounding, wait } = createDesk();
  const slide = (stuff, how, seconds = 0.4) => {
    for (let t = 0; t < seconds; t += 0.04) {
      sounds.scrape(stuff, { strength: 1, pace: 1, size: 1, ...how });
      wait(0.04);
    }
  };
  /** the loops that somebody hears right now */
  const heard = () => {
    const closed = new Set(card.gains.filter(({ gain }) => gain.goalAt(card.currentTime) === 0));
    return card.sources.filter((source) => source.loop && card.isHeard(source, closed)).map(({ buffer }) => buffer);
  };
  const silence = heard().length;
  const own = new Map();
  for (const stuff of GROUNDS) {
    slide(stuff);
    const loops = heard();
    assert.equal(loops.length, silence + 1, `${stuff}: one loop`);
    own.set(stuff, loops.at(-1));
    slide(stuff, { rub: 1 });
    assert.equal(heard().length, silence + 2, `${stuff}: and a purr`);
    wait(3);
    assert.equal(heard().length, silence, `${stuff} is still heard after three seconds`);
  }
  assert.ok(new Set(own.values()).size >= 5, 'they all sound the same');
  const built = sounding();
  for (const stuff of GROUNDS) slide(stuff, { rub: 0.5, size: 0.19, pace: 2.4 });
  wait(3);
  assert.equal(sounding(), built, 'a loop was built twice');
});

/** what is left of samples behind a band pass filter of the sound card, as the standard describes it */
function throughBand(samples, rate, { frequency, Q }) {
  const turn = (2 * Math.PI * frequency.goal) / rate;
  const wide = Math.sin(turn) / (2 * Q.goal);
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return samples.map((x) => {
    const y = (wide * (x - x2) + 2 * Math.cos(turn) * y1 - (1 - wide) * y2) / (1 + wide);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  });
}
test('no ground is much louder or softer than the others', () => {
  for (const pace of [1, 2.5]) {
    const loud = GROUNDS.map((stuff) => {
      const { card, sounds } = createDesk();
      const before = card.sources.length;
      sounds.scrape(stuff, { strength: 1, pace });
      const [{ buffer, playbackRate, targets }] = card.sources.slice(before);
      const samples = buffer.getChannelData(0);
      const heard = throughBand(samples, (samples.length / buffer.duration) * playbackRate.goal, targets[0]);
      const [[, level]] = targets[0].targets[0].gain.plan;
      return 10 * Math.log10((level ** 2 * heard.reduce((sum, x) => sum + x * x, 0)) / heard.length); // decibels
    });
    const usual = [...loud].sort((a, b) => a - b)[GROUNDS.length >> 1];
    loud.forEach((x, i) => assert.ok(Math.abs(x - usual) < 3.5, `${GROUNDS[i]} at pace ${pace}: ${(x - usual).toFixed(1)} decibels`));
  }
});

test('no loop falls silent for a moment where it begins anew', () => {
  const { card, sounds } = createDesk();
  for (const stuff of ['sand', 'snow', 'ice', 'metal', 'leaves']) sounds.scrape(stuff, { strength: 1, rub: 1 });
  const loops = card.sources.filter(({ loop, buffer }) => loop && buffer.duration > 5);
  assert.equal(loops.length, 6, 'five grounds and the purr');
  for (const [i, { buffer }] of loops.entries()) {
    const samples = buffer.getChannelData(0);
    const count = samples.length;
    const part = Math.round((count / buffer.duration) * 0.02);
    /** how strong 20 milliseconds are, from any sample on. After the last one comes the first one again */
    const strengthFrom = (from) => {
      let sum = 0;
      for (let k = 0; k < part; k++) sum += samples[(from + k) % count] ** 2;
      return Math.sqrt(sum / part);
    };
    const quietest = (from, to) => {
      let least = Infinity;
      for (let k = from; k < to; k += part >> 2) least = Math.min(least, strengthFrom(k));
      return least;
    };
    const [seam, elsewhere] = [quietest(count - 10 * part, count + 10 * part), quietest(12 * part, count - 12 * part)];
    assert.ok(seam > 0.5 * elsewhere, `loop ${i}: ${seam.toFixed(4)} at the seam, ${elsewhere.toFixed(4)} elsewhere`);
  }
});

test('landings, cracks and ice that breaks end by themselves', () => {
  const { sounds, sounding, wait } = createDesk();
  const list = [
    ...GROUNDS.flatMap((stuff) => [0, 1].map((power) => ['land', stuff, power, 0.19 + power])),
    ['crack', 0, -1],
    ['crack', 1, 1],
    ['shatter', 0.19],
    ['shatter', 1.4],
  ];
  for (const [name, ...options] of list) {
    sounds[name](...options);
    assert.ok(sounding() > 0, `${name} ${options.join()} is silent`);
    wait(8);
    assert.equal(sounding(), 0, `${name} ${options.join()} is still heard after 8 seconds`);
  }
});

test('a geyser far away is quieter, and more of it comes out of the deep water', () => {
  const card = createSoundCard();
  const engine = createEngine(card);
  const music = createMusic(engine, 'cetus');
  const sounds = createSounds(engine, () => music);
  const { water, reverb } = engine.out.effects;
  /** how much of what a node gives away arrives at another one */
  const arrives = (node, goal) =>
    node.targets.reduce((sum, next) => sum + (next === goal ? 1 : (next.gain?.goal ?? 1) * arrives(next, goal)), 0);
  for (const name of ['rumble', 'eruption']) {
    let last = null;
    for (const closeness of [1, 0.7, 0.4, 0.1]) {
      sounds[name](...(name === 'eruption' ? ['volcano'] : []), closeness, 0);
      const side = card.panners.at(-1);
      const [straight, deep] = [water, reverb].map((goal) => arrives(side, goal));
      if (last) assert.ok(straight < last.straight, `${name}: as loud at ${closeness} as from closer by`);
      if (last) assert.ok(deep / straight > last.share, `${name}: at ${closeness} there is less water in it than from closer by`);
      last = { straight, share: deep / straight };
    }
  }
});

test('the splash of a wild animal gets softer with the distance, and from far away nobody hears it', () => {
  for (const strength of [0, 1])
    for (const isIn of [true, false]) {
      const { card, sounds, wait } = createDesk();
      const scene = { player: { position: new Vector3() }, time: 0 };
      const { splashed } = createVoices({ world: nothing, scene, groups: [], effects: nothing, audio: sounds, chance: dice });
      /** the loudest of all that is heard of it */
      const loudAt = (far) => {
        const before = card.gains.length;
        splashed({ position: new Vector3(far, 0, 0) }, strength, isIn);
        wait(4);
        return Math.max(0, ...card.gains.slice(before).flatMap(({ gain }) => gain.plan.map(([, value]) => value)));
      };
      const loud = [0, 120, 240, 360, 420, 640].map(loudAt);
      assert.ok(loud[0] > 0.03, 'silent right beside you');
      for (const i of [1, 2, 3]) assert.ok(loud[i] < 0.9 * loud[i - 1], `${loud.map((x) => x.toFixed(3))}`);
      assert.deepEqual(loud.slice(4), [0, 0], 'farther away nobody hears one');
    }
});

test('the splash of a wild animal comes from where it is, and is as dull as everything else while you are below the surface', () => {
  const card = createSoundCard();
  const engine = createEngine(card);
  const music = createMusic(engine, 'cetus');
  const sounds = createSounds(engine, () => music);
  const water = card.filters[0]; // everything around you runs through it, what you do yourself does not
  const { splashed } = createVoices({
    world: nothing,
    scene: { player: { position: new Vector3() } },
    groups: [],
    effects: nothing,
    audio: sounds,
    chance: dice,
  });
  /** how much of it finds a way past the water, and on which side all the rest is heard */
  const listenTo = (play) => {
    const [before, sides] = [card.sources.length, card.panners.length];
    play();
    const played = card.sources.slice(before);
    assert.ok(played.length > 5, 'water, a thud and bubbles');
    return {
      clear: played.filter((source) => card.isHeard(source, new Set([water]))).length / played.length,
      sides: card.panners.slice(sides).map(({ pan }) => pan.goal),
    };
  };
  assert.equal(listenTo(() => sounds.splash(1, true)).clear, 1, 'your own');
  for (const side of [-1, 1]) {
    const { clear, sides } = listenTo(() => splashed({ position: new Vector3(60 * side, 0, 0) }, 1, false)); // the camera looks along -z
    assert.equal(clear, 0, 'it is heard past the water');
    assert.ok(sides.length === 1 && sides[0] * side > 0.5, `${sides} for one at ${side}`);
  }
});

test('a calf holds its breath in the sea, as you and all others do', () => {
  const blown = [];
  const world = { sunk: ({ y }) => -y }; // the surface lies at 0
  const scene = { player: { position: new Vector3() }, planet: {}, time: 0 };
  const audio = { blow: (species) => blown.push(species) };
  const { young } = createVoices({ world, scene, groups: [], effects: nothing, audio, chance: dice });
  const breatheAt = (height) =>
    young.onBreath({ species: 'humpback', position: new Vector3(0, height, 0), length: 4, spec: { length: 12.6 } });
  breatheAt(-40);
  assert.deepEqual(blown, [], 'it blows below the surface');
  breatheAt(3);
  assert.deepEqual(blown, ['humpback']);
});

test('a plant that answers the song of somebody else is as far away as it is from you, not from the singer', () => {
  const R = 3000;
  const [you, singer] = [new Vector3(0, R + 20, 0), new Vector3(500, R + 20, 0)];
  const plants = [you, singer].map((position) => position.clone().add(new Vector3(0, -20, 12)));
  const planet = { kind: 'planet', position: new Vector3(), radius: R };
  const growth = { answers: () => plants.map((place) => ({ rings: 'wood', wait: 0.1, size: 0.5, strength: 1, place: place.clone() })) };
  const echo = createEcho({ survey: { nearest: () => planet, exactAltitude: () => 20 }, waves: nothing, growth });
  const near = plants[0].distanceTo(you);
  const far = plants[1].distanceTo(you);
  assert.deepEqual(
    echo(you).map(({ distance }) => distance),
    [near, far],
    'your own song',
  );
  let heard = null;
  const audio = { voice() {}, chimes: (answers) => (heard = answers.map(({ distance }) => distance)) };
  const scene = { player: { position: you, seed: 1 }, time: 0 };
  const voices = createVoices({ world: { echo }, scene, groups: [], effects: nothing, audio, chance: dice });
  voices.sound({ position: singer, species: 'humpback', seed: 3 }, {}, 'song');
  assert.deepEqual(heard, [near, far], 'the song of another one');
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

test('what a ground sounds like is painted little by little before anybody touches one, so that the picture does not stop at the first touch', () => {
  const { card, sounds, wait } = createDesk();
  let painted = 0;
  const { createBuffer } = card;
  card.createBuffer = (...size) => (painted++, createBuffer(...size));
  const touchAll = () => {
    for (const stuff of GROUNDS) sounds.scrape(stuff, { strength: 1, rub: 1 });
    for (let i = 0; i < 9; i++) sounds.crack(1);
    sounds.shatter();
    sounds.chimes(
      ['glass', 'wood', 'bowl', 'crystal', 'metal'].map((rings) => ({
        ...{ rings, wait: 0, size: 0.5 },
        distance: 5,
        pan: 0,
        strength: 1,
      })),
    );
    for (const place of ['ice', 'star', 'volcano']) sounds.near(place, 1);
    sounds.breach();
  };
  wait(25);
  assert.ok(painted > 15, `${painted} sounds in the first seconds`);
  painted = 0;
  touchAll();
  assert.equal(painted, 0, 'something was still painted when it was needed');
});

test('a sound that is needed at once is the same as one that had all the time, and nothing of it is painted twice', () => {
  let strokes = 0;
  const painting = {
    ...{ name: 'test', seconds: 1, rate: 8000 },
    *paint({ samples }, random) {
      for (let i = 0; i < samples.length; i++) {
        samples[i] = random() - 0.5;
        if (i % 100) continue;
        strokes++;
        yield;
      }
    },
  };
  const listOf = (samples) => /** @type {any} */ ([...samples]);
  const [early, late] = [createShelf({ bufferOf: listOf }), createShelf({ bufferOf: listOf })];
  early.expect(painting);
  let most = 0;
  for (let i = 0; i < 80; i++) {
    const before = strokes;
    early.tick();
    most = Math.max(most, strokes - before);
  }
  assert.ok(strokes === 80 && most <= 4, `${strokes} strokes, at most ${most} of them at once`);
  const sound = early.take(painting);
  assert.equal(strokes, 80);
  late.expect(painting);
  for (let i = 0; i < 5; i++) late.tick();
  assert.ok(strokes < 160, 'it is not through yet');
  assert.deepEqual(late.take(painting), sound);
  assert.equal(strokes, 160);
  late.tick();
  assert.equal(late.take(painting), late.take(painting));
  assert.equal(strokes, 160);
});
