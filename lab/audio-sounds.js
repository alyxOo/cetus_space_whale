// All sounds after each other. usage: node test/lab.mjs lab/audio-sounds.js set=voices|far|eat|breath|news|places|sing
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { render, saveSound } from './audio-kit.js';

const { set = 'voices' } = window.labOptions ?? {};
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
    (p) => [0, 1, 2, 3, 4, 5, 6, 7].forEach((i) => setTimeout(() => p.sounds.blip(), i)),
  ],
  breath: ['humpback', 'bluewhale', 'spermwhale', 'orca', 'dolphin', 'narwhal'].map((id) => (p) => p.sounds.blow(id)),
  news: ['gate', 'awake', 'friend', 'discover', 'comet', 'pulsar', 'splash', 'roll', 'bump'].map((name) => (p) => p.sounds[name](1)),
  places: ['blackhole', 'wind', 'ice', 'star', 'pulsar'].map((name) => (p) => (p.place = name)),
};
const every = 3;
if (set === 'sing') {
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
  const { buffer, cost } = await render(
    actions.length * every,
    (context) => {
      const engine = createEngine(context);
      const music = createMusic(engine, 'cetus');
      music.stop(0.01);
      return { voices: createVoices(engine), sounds: createSounds(engine, () => music) };
    },
    steps.sort((a, b) => a[0] - b[0]),
  );
  await saveSound('audio-' + set, buffer);
  console.log(set, cost.toFixed(2));
}
window.labDone();
