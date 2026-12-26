// Writes every call of every animal as a wav file, to listen to: three adults and a calf after each other.
// usage: node test/audio-voices.mjs [folder], without one they go to shots/voices. The checks stand in test/calls.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { wav } from '../lab/audio-kit.js';
import { paintSound } from '../src/audio/calls.js';
import { SPECIES_IDS } from '../src/data/species.js';

const folder = process.argv[2] ?? path.join(import.meta.dirname, '../shots/voices');
const PAUSE = 0.3; // seconds between two animals

fs.mkdirSync(folder, { recursive: true });
for (const species of SPECIES_IDS)
  for (const kind of ['call', 'answer', 'song', 'click', 'buzz', 'whisper']) {
    const sounds = [
      { seed: 1, turn: 1 },
      { seed: 2, turn: 2 },
      { seed: 3, turn: 3 },
      { seed: 9, calf: true },
    ].map((who) => paintSound(species, kind, who));
    const [{ rate }] = sounds;
    const pause = new Array(Math.ceil(PAUSE * rate)).fill(0);
    const samples = Float32Array.from(sounds.flatMap((sound) => [...sound.samples, ...pause]));
    const buffer = { numberOfChannels: 1, length: samples.length, sampleRate: rate, getChannelData: () => samples };
    fs.writeFileSync(path.join(folder, `${species}-${kind}.wav`), wav(buffer));
  }
console.log('written to ' + folder);
