// A short journey: drifting, travelling, near a world, the finale, with animals speaking on the way. usage: piece=solar seed=2
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { createSounds } from '../src/audio/sounds.js';
import { createVoices } from '../src/audio/voices.js';
import { render, saveSound } from './audio-kit.js';

const { piece = 'cetus', seed = '1' } = window.labOptions ?? {};
const steps = [];
for (let t = 0.04; t < 44; t += 0.04)
  steps.push([
    t,
    (p) => {
      p.music.schedule(p.context.currentTime + 0.22);
      p.voices.tick();
      p.sounds.tick();
      p.engine.tick(0.04);
    },
  ]);
const at = (t, action) => steps.push([t, action]);
at(5, (p) => p.voices.voice('humpback', 'call', { seed: 3, distance: 40 }));
at(10, (p) => (p.music.layers(3), p.music.mood('travel')));
at(15, (p) => p.voices.voice('orca', 'call', { seed: 3, distance: 60, pan: 0.6 }));
at(18, (p) => p.sounds.gate(1));
at(22, (p) => (p.music.layers(5), p.music.mood('near')));
at(26, (p) => p.voices.voice('dolphin', 'call', { seed: 8, distance: 20 }));
at(32, (p) => (p.music.layers(6), p.music.mood('finale'), p.sounds.awake(2)));
const { buffer, cost } = await render(
  44,
  (context) => {
    const engine = createEngine(context);
    const music = createMusic(engine, piece, { seed: Number(seed) });
    engine.setEcho(music.sixteenth * 3);
    return { context, engine, music, voices: createVoices(engine), sounds: createSounds(engine, () => music) };
  },
  steps,
);
await saveSound('audio-journey-' + piece, buffer);
console.log('journey', piece, cost.toFixed(2));
window.labDone();
