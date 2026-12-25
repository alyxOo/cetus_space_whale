// All sounds after each other. usage: node test/lab.mjs lab/audio-sounds.js set=voices|far|dolphin|eat|breath|news|places|chimes|sing|ground|ice
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { render, saveSound } from './audio-kit.js';

const { set = 'voices', size = 1 } = window.labOptions ?? {};
const GROUNDS = ['sand', 'dust', 'ash', 'earth', 'salt', 'snow', 'leaves', 'ice', 'crystal', 'metal', 'water', 'fire'];
const kinds = ['call', 'answer', 'click', 'buzz', 'whisper'];
const SETS = {
  voices: SPECIES_IDS.map((id, i) => (p) => p.voices.voice(id, 'call', { seed: i + 3, distance: 12, pan: (i % 3) - 1 })),
  far: ['humpback', 'bluewhale', 'spermwhale', 'orca', 'dolphin', 'narwhal'].flatMap((id) =>
    [300, 1500].map((distance) => (p) => p.voices.voice(id, 'call', { seed: 4, distance })),
  ),
  dolphin: kinds.map((kind) => (p) => p.voices.voice('dolphin', kind, { seed: 5, distance: 10, to: 77 })),
  eat: [
    ...['humpback', 'bluewhale'].flatMap((id) => [(p) => p.sounds.gulp(id), (p) => p.sounds.strain(id)]),
    (p) => p.sounds.snap('orca'),
    (p) => p.sounds.snap('dolphin'),
    (p) => p.sounds.suck(),
  ],
  breath: ['humpback', 'bluewhale', 'spermwhale', 'orca', 'dolphin', 'narwhal'].map((id) => (p) => p.sounds.blow(id)),
  news: ['gate', 'awake', 'friend', 'discover', 'comet', 'pulsar', 'splash', 'roll', 'bump'].map((name) => (p) => p.sounds[name](1)),
  ice: [(p) => p.sounds.crack(0.2, -0.5), (p) => p.sounds.crack(1, 0.5), (p) => p.sounds.shatter(Number(size)), () => {}],
  places: ['blackhole', 'wind', 'ice', 'star', 'pulsar'].map((name) => (p) => (p.place = name)),
};
// what a wood, a meadow, a reef and so on answer to one call, as in world/growth/answers.js: every kind first right around you, then from the hills
SETS.chimes = ['glass', 'wood', 'bowl', 'crystal', 'metal'].flatMap((rings, n) =>
  [20, 260].map((near) => (p) => {
    p.voices.voice('humpback', 'call', { seed: n + 3, distance: 12 });
    const answers = Array.from({ length: 14 }, (_, i) => ({
      rings,
      wait: 0.15 + i * 0.17,
      size: ((i * 7) % 14) / 14,
      distance: near + i * 25,
    }));
    p.sounds.chimes(answers.map((answer, i) => ({ ...answer, pan: ((i % 5) - 2) / 2.5, strength: 1 - i * 0.04 })));
  }),
);
const every = set === 'chimes' ? 7 : 3;
/** all sounds without the music. steps: [[seconds, action], ...] */
async function save(seconds, steps) {
  const { buffer, cost } = await render(
    seconds,
    (context) => {
      const engine = createEngine(context);
      const music = createMusic(engine, 'cetus');
      if (set !== 'chimes') music.stop(0.01); // chimes ask it for its chord
      return { voices: createVoices(engine), sounds: createSounds(engine, () => music) };
    },
    steps.sort((a, b) => a[0] - b[0]),
  );
  await saveSound('audio-' + set, buffer);
  console.log(set, cost.toFixed(2));
}
if (set === 'ground') {
  // a landing, a slide that gets faster, and at the end it rolls about
  const steps = [];
  GROUNDS.forEach((stuff, i) => {
    const from = 0.1 + i * 4;
    steps.push([from, (p) => p.sounds.land(stuff, 0.8, 1)]);
    for (let t = 0.05; t < 3.1; t += 1 / 60)
      steps.push([from + t, (p) => p.sounds.scrape(stuff, { strength: 1, pace: 0.6 + t * 0.4, size: Number(size), rub: t > 1.8 ? 1 : 0 })]);
  });
  await save(GROUNDS.length * 4, steps);
} else if (set === 'sing') {
  // the player sings for six seconds, diving and climbing, once with each kind of voice
  const list = ['humpback', 'bluewhale', 'orca', 'dolphin', 'whaleshark'];
  const steps = [];
  list.forEach((id, i) => {
    steps.push([0.1 + i * 7, (p) => p.voices.singStart(id, 5)]);
    for (let t = 0.05; t < 6; t += 0.05) steps.push([0.1 + i * 7 + t, (p) => p.voices.singMove(Math.sin(t * 1.4), t > 3 ? 1 : 0)]);
    steps.push([0.1 + i * 7 + 6, (p) => p.voices.singStop()]);
  });
  const { buffer, cost } = await render(list.length * 7, (context) => ({ voices: createVoices(createEngine(context)) }), steps);
  await saveSound('audio-sing', buffer);
  console.log('sing', cost.toFixed(2));
} else {
  const actions = SETS[set];
  const steps = actions.map((action, i) => [0.1 + i * every, action]);
  if (set === 'places')
    for (let t = 0.2; t < actions.length * every; t += 0.1) steps.push([t + 0.013, (p) => (p.sounds.near(p.place, 1), p.sounds.tick())]);
  await save(actions.length * every, steps);
}
window.labDone();
