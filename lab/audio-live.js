// Runs the real thing on a real AudioContext and calls everything the game can call
import { audio } from '../src/audio/audio.js';
import { SPECIES_IDS } from '../src/data/species.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// before the first click nothing may break
audio.layers(3);
audio.mood('travel');
audio.speed(500);
audio.singStart('humpback', 1);
audio.singMove(0, 1);
audio.singStop();
console.log('silent before start:', audio.voice('dolphin', 'call', { seed: 1 }), audio.now, audio.kicks.length, audio.running);

const began = performance.now();
audio.start();
console.log('start took', (performance.now() - began).toFixed(0), 'ms');
await wait(600);
console.log('running', audio.running, 'now', audio.now.toFixed(2), 'kicks planned', audio.kicks.length);
audio.prepare('humpback', 1);
let worst = 0;
let where = '';
const timed = (name, action) => {
  const t = performance.now();
  const result = action();
  const took = performance.now() - t;
  if (took > worst) [worst, where] = [took, name];
  return result;
};
for (const id of SPECIES_IDS)
  for (const kind of ['call', 'answer', 'song', 'click', 'buzz', 'whisper'])
    timed(`${id} ${kind}`, () =>
      audio.voice(id, kind, { seed: 3, distance: Math.random() * 900, pan: Math.random() * 2 - 1, to: 9, calf: Math.random() < 0.2 }),
    );
console.log('slowest voice', where, worst.toFixed(0), 'ms');
worst = 0;
for (const id of SPECIES_IDS) {
  timed(id + ' singStart', () => audio.singStart(id, 4));
  for (let i = 0; i < 12; i++) {
    timed(id + ' singMove', () => audio.singMove(Math.sin(i), i / 12));
    await wait(16);
  }
  audio.singStop();
  timed(id + ' eats', () => (audio.gulp(id), audio.strain(id), audio.snap(id), audio.blow(id), audio.blow(id, { distance: 80, pan: 1 })));
}
for (const name of ['suck', 'blip', 'roll', 'bump', 'gate', 'awake', 'friend', 'discover', 'comet', 'pulsar'])
  timed(name, () => audio[name]());
audio.splash(1, true);
for (let i = 0; i < 30; i++) {
  for (const place of ['blackhole', 'wind', 'ice', 'star', 'pulsar']) timed(place, () => audio.near(place, 0.8, 0.2));
  audio.filterRush(0.7);
  audio.speed(100 + i * 60);
  audio.inCloud(i % 10 < 5);
  await wait(16);
}
console.log('slowest sound', where, worst.toFixed(0), 'ms');
const before = audio.now;
audio.sleep();
await wait(300);
const asleep = audio.now;
await wait(300);
console.log('sleeps', audio.now === asleep, asleep - before < 0.4);
audio.start();
for (const piece of ['solar', 'endless', 'cetus']) {
  timed('piece ' + piece, () => audio.piece(piece, 7));
  audio.mood('finale');
  await wait(700);
  audio.mood('near');
}
audio.mute(true);
await wait(100);
audio.mute(false);
const kicks = [...audio.kicks];
console.log(
  'kicks rise',
  kicks.every((t, i) => !i || t >= kicks[i - 1] - 0.01 || kicks.length < 2),
  kicks.length,
  'still running',
  audio.running,
);
window.labDone();
