// A piece of the music as a sound file. usage: node test/lab.mjs lab/audio-music.js piece=cetus mood=travel layers=6 seconds=24 light=1 (as on a phone)
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { render, saveSound } from './audio-kit.js';

const { piece = 'cetus', mood = 'travel', layers = '6', seconds = '24', light } = window.labOptions ?? {};
const length = Number(seconds);
let kicks = 0;
const { buffer, cost } = await render(
  length,
  (context) => {
    const engine = createEngine(context, { light: !!light });
    const music = createMusic(engine, piece, { seed: 3 });
    engine.setEcho(music.sixteenth * 3);
    music.layers(Number(layers), true);
    music.mood(mood);
    music.schedule(1);
    return music;
  },
  Array.from({ length: Math.floor(length * 2) - 1 }, (_, i) => [
    0.5 + i / 2,
    (music) => (music.schedule(1.1 + i / 2), (kicks = music.kicks.length)),
  ]),
);
await saveSound(`audio-${piece}-${mood}-${layers}`, buffer);
console.log(piece, mood, layers, light ? 'light' : '', 'kicks', kicks, 'cost', cost.toFixed(2), 'seconds of computing per second of music');
window.labDone();
