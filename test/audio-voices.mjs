// Checks every call of every animal without a browser: finite, not clipped, no offset, the right pitch, and two animals never sound the same.
// usage: node test/audio-voices.mjs [folder], with a folder it also writes wav files to listen to
import fs from 'node:fs';
import path from 'node:path';
import { paintSound, whistleOf } from '../src/audio/calls.js';
import { SPECIES_IDS } from '../src/data/species.js';

const KINDS = ['call', 'answer', 'song', 'click', 'buzz', 'whisper'];
const folder = process.argv[2];
const problems = [];

export function wav(samples, rate) {
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((x, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
  return data;
}
/** strongest frequency of a sound, from a slow but simple Fourier sum over the given range */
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
const expect = (ok, text) => ok || problems.push(text);

for (const species of SPECIES_IDS)
  for (const kind of KINDS) {
    const name = `${species} ${kind}`;
    const sounds = [1, 2, 3].map((seed) => paintSound(species, kind, { seed, turn: seed }));
    sounds.push(paintSound(species, kind, { seed: 9, calf: true }));
    for (const sound of sounds) {
      let sum = 0;
      let peak = 0;
      for (const x of sound.samples) {
        sum += x;
        peak = Math.max(peak, Math.abs(x));
      }
      expect(Number.isFinite(sum) && Number.isFinite(peak), `${name}: broken numbers`);
      expect(peak <= 0.981 && peak > 0.02, `${name}: peak ${peak.toFixed(2)}`);
      expect(Math.abs(sum / sound.samples.length) < 0.01, `${name}: offset ${(sum / sound.samples.length).toFixed(3)}`);
      expect(sound.seconds > 0.2 && sound.seconds < 7, `${name}: ${sound.seconds.toFixed(1)} s`);
    }
    const again = paintSound(species, kind, { seed: 1, turn: 1 });
    expect(
      again.samples.every((x, i) => x === sounds[0].samples[i]),
      `${name}: not repeatable`,
    );
    expect(
      sounds[1].samples.some((x, i) => Math.abs(x - (sounds[0].samples[i] ?? 0)) > 0.01),
      `${name}: two animals sound the same`,
    );
    if (folder) {
      fs.mkdirSync(folder, { recursive: true });
      const longest = sounds.reduce((n, s) => n + s.samples.length + s.rate * 0.3, 0);
      const all = new Float32Array(Math.ceil(longest));
      let at = 0;
      for (const s of sounds) {
        all.set(s.samples, at);
        at += Math.floor(s.samples.length + s.rate * 0.3);
      }
      fs.writeFileSync(path.join(folder, `${species}-${kind}.wav`), wav(all, sounds[0].rate));
    }
  }
// what studies of the real animals measured
const near = (value, low, high, text) => expect(value >= low && value <= high, `${text}: ${value.toFixed(1)}, expected ${low} to ${high}`);
near(strongest(paintSound('humpback', 'call', { seed: 4 }), 40, 900, 4), 80, 170, 'wop, strongest frequency');
near(paintSound('humpback', 'call', { seed: 4 }).seconds, 0.9, 1.3, 'wop, length');
for (const seed of [1, 5, 9]) near(whistleOf(seed).pitch(0.5), 3500, 13500, 'signature whistle');
console.log(problems.join('\n') || `ok: ${SPECIES_IDS.length * KINDS.length} sounds`);
process.exit(problems.length ? 1 : 0);
