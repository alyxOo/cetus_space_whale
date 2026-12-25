// What the animals say, sample by sample: every call is clean and repeatable, and it is what studies of the real animals measured.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CALLS, paintSound } from '../src/audio/calls.js';
import { whistleOf } from '../src/audio/calls/dolphin.js';
import { individualOf } from '../src/audio/calls/individual.js';
import { createStrip, DEEP, rush } from '../src/audio/synth.js';
import { createRandom } from '../src/core/random.js';
import { SPECIES_IDS } from '../src/data/species.js';

const KINDS = ['call', 'answer', 'song', 'click', 'buzz', 'whisper'];

/** how strong one pitch is in a sound, from a slow but simple Fourier sum */
function powerAt({ samples, rate }, pitch) {
  let re = 0;
  let im = 0;
  for (let i = 0; i < samples.length; i++) {
    re += samples[i] * Math.cos((2 * Math.PI * pitch * i) / rate);
    im += samples[i] * Math.sin((2 * Math.PI * pitch * i) / rate);
  }
  return re * re + im * im;
}
const steps = (low, high, step) => Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, i) => low + i * step);
/** the strongest pitch between low and high */
const strongest = (sound, low, high, step) =>
  steps(low, high, step)
    .map((pitch) => [powerAt(sound, pitch), pitch])
    .reduce((a, b) => (b[0] > a[0] ? b : a))[1];
/** how strong everything between low and high is together, in a sound that is not longer than a third of a second */
const powerIn = (sound, low, high) => steps(low, high, 3).reduce((sum, pitch) => sum + powerAt(sound, pitch), 0);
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
      const [{ samples: first }] = adults;
      assert.deepEqual(paintSound(species, kind, { seed: 1, turn: 1 }).samples, first, `${name}: another sound the second time`);
      // the same moment of the same song, only another singer
      for (const seed of [2, 3])
        assert.ok(
          paintSound(species, kind, { seed, turn: 1 }).samples.some((x, i) => Math.abs(x - (first[i] ?? 0)) > 0.01),
          `${name}: animals 1 and ${seed} sound the same`,
        );
    }
});

test('whoever paints a rush of water asks how loud it is as seldom as how high, or the first touch of a wood would make the picture stutter', () => {
  const strip = createStrip(0.5, DEEP);
  let asked = 0;
  const level = (u) => {
    asked++;
    return u;
  };
  rush(strip, { seconds: 0.5, level, low: 100, high: 4000, random: createRandom(1) });
  assert.ok(asked < strip.samples.length / 10, `${asked} times for ${strip.samples.length} samples`);
  const loudest = (from, to) => Math.max(...strip.samples.slice(from * DEEP, to * DEEP).map(Math.abs));
  assert.ok(loudest(0, 0.05) < 0.25 * loudest(0.45, 0.5), 'and it still swells');
});

test('the wop and the grunts of humpbacks and the whistles of dolphins are what studies of the real animals measured', () => {
  const wop = paintSound('humpback', 'call', { seed: 4 });
  between(strongest(wop, 40, 900, 4), 80, 170, 'wop, strongest pitch');
  between(wop.seconds, 0.9, 1.3, 'wop, seconds');
  for (const seed of [1, 5, 9]) between(whistleOf(seed).pitch(0.5), 3500, 13500, 'signature whistle');
  for (const seed of [1, 2, 3, 137]) {
    const { samples, rate } = paintSound('humpback', 'buzz', { seed });
    const grunt = { samples: samples.slice(0, 0.29 * rate), rate }; // the first one of the row
    const { pitch } = individualOf('humpback', seed, { calf: false });
    const [below, there] = [190, 376].map((middle) => powerIn(grunt, (middle - 80) * pitch, (middle + 80) * pitch));
    assert.ok(there > 1.3 * below, `the grunts of ${seed} are not strongest near 376 Hz`);
  }
});

test('the song of the humpbacks is made of whole phrases, three for each theme, in every sea', () => {
  for (let sea = 0; sea < 6; sea++) {
    const phrases = [0];
    for (let turn = 0; turn < 75; turn++) {
      phrases[phrases.length - 1]++;
      if (paintSound('humpback', 'song', { turn, sea }).pause > 1) phrases.push(0); // only a phrase ends with a long one
    }
    assert.equal(phrases.pop(), 0, `sea ${sea}: the song breaks off`);
    assert.deepEqual([...new Set(phrases)].sort(), [4, 5, 6], `sea ${sea}: ${phrases}`);
    for (let i = 0; i < 15; i += 3) assert.equal(new Set(phrases.slice(i, i + 3)).size, 1, `sea ${sea}: ${phrases}`);
  }
});

test('a phrase takes about as long as its species says', () => {
  for (const species of SPECIES_IDS) {
    const { phrase } = CALLS[species];
    if (!phrase) continue;
    const parts = Array.from({ length: 60 }, (_, turn) => paintSound(species, 'song', { seed: 1 + (turn % 4), turn }));
    const each = parts.reduce((sum, { seconds, pause }) => sum + seconds + pause, 0) / parts.length;
    between(each / phrase.each, 0.88, 1.12, `${species}, one part takes ${each} seconds`);
  }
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

test('a calf plays with the time, but it leaves out no click', () => {
  for (let pod = 0; pod < 7; pod++) {
    const countOf = (calf, turn) => rhythmOf(paintSound('spermwhale', 'call', { seed: 5, pod, turn, calf })).length;
    for (let turn = 0; turn < 20; turn++) assert.equal(countOf(true, turn), countOf(false, 0), `family ${pod}, turn ${turn}`);
  }
});
