// A sound card that really computes, and an ear: what comes out of the loudspeaker sample by sample, in Node and without a browser, and how loud that is.
// It knows what the game uses, and works as the standard for sound in browsers describes it. lab/audio-loudness.js measures the same with a real one.
import { compress } from './ear/compressor.mjs';
import { createReverb } from './ear/reverb.mjs';

const BLOCK = 128; // samples that are worked out at once
const GIBBS = 0.848; // browsers make their saws and squares so much smaller, so that none of their corners passes 1
const SILENCE = new Float32Array(BLOCK);

/** something that can be turned while it sounds */
class Param {
  inputs = [];
  plan = []; // what is still to come: { how, at, value, slow }
  constructor(card, value) {
    Object.assign(this, { card, from: value, since: 0, goal: value, slow: 0, out: new Float32Array(BLOCK) });
  }
  add(how, value, at, slow = 0) {
    if (![value, at, slow].every(Number.isFinite)) throw new Error(`${how} ${value} at ${at}`);
    let i = this.plan.length;
    while (i > 0 && this.plan[i - 1].at > at) i--;
    this.plan.splice(i, 0, { how, at, value, slow });
  }
  get value() {
    return this.valueAt(this.card.currentTime);
  }
  set value(x) {
    Object.assign(this, { from: x, goal: x, slow: 0, since: this.card.currentTime });
  }
  setValueAtTime(x, at) {
    this.add('set', x, at);
  }
  linearRampToValueAtTime(x, at) {
    this.add('line', x, at);
  }
  exponentialRampToValueAtTime(x, at) {
    this.add('curve', x, at);
  }
  setTargetAtTime(x, at, slow) {
    this.add('toward', x, at, slow);
  }
  cancelScheduledValues(at) {
    this.plan = this.plan.filter((step) => step.at < at);
  }
  /** by itself, without what others add to it */
  valueAt(t) {
    const [next] = this.plan;
    if (next && t < next.at && (next.how === 'line' || next.how === 'curve')) {
      const share = Math.max(0, (t - this.since) / (next.at - this.since));
      if (next.how === 'line') return this.from + (next.value - this.from) * share;
      return this.from > 0 ? this.from * (next.value / this.from) ** share : this.from;
    }
    return this.slow ? this.goal + (this.from - this.goal) * Math.exp(-(t - this.since) / this.slow) : this.from;
  }
  /** the values of a block, or a single number if they are all the same */
  read(block) {
    const { rate } = this.card;
    const t = (block * BLOCK) / rate;
    const { out, inputs, plan } = this;
    const isStill =
      !inputs.length &&
      !(plan.length && plan[0].at < t + BLOCK / rate) &&
      !(plan.length && plan[0].how !== 'set' && plan[0].how !== 'toward');
    if (isStill && (!this.slow || t - this.since > 16 * this.slow)) return this.valueAt(t);
    for (let i = 0; i < BLOCK; i++) {
      const at = t + i / rate;
      while (plan.length && plan[0].at <= at) this.take();
      out[i] = this.valueAt(at);
    }
    for (const input of inputs) {
      const [wave] = input.pull(block);
      if (wave) for (let i = 0; i < BLOCK; i++) out[i] += wave[i];
    }
    return out;
  }
  take() {
    const { how, at, value, slow } = this.plan[0];
    const now = how === 'toward' ? this.valueAt(at) : value;
    this.plan.shift();
    Object.assign(this, { from: now, since: at, goal: value, slow: how === 'toward' ? slow : 0 });
  }
}

/** pull(block) gives [left, right], [both] or nothing at all for silence */
class Node {
  inputs = [];
  targets = [];
  at = -1; // the block that was worked out last, and
  heard = []; // what it was
  constructor(card) {
    this.card = card;
  }
  connect(target) {
    this.targets.push(target);
    target.inputs.push(this);
    if (target.isAsleep) target.wake();
    return target;
  }
  disconnect() {
    for (const { inputs } of this.targets) if (inputs.includes(this)) inputs.splice(inputs.indexOf(this), 1);
  }
  /** nothing comes in any more, so nobody has to ask it until something new is plugged in */
  wake() {
    this.isAsleep = false;
    for (const target of this.targets) {
      target.inputs.push(this);
      if (target.isAsleep) target.wake();
    }
  }
  pull(block) {
    if (this.at === block) return this.heard;
    this.at = block;
    return (this.heard = this.work(block));
  }
  /** all that comes in, added up */
  sum(block) {
    let left = null;
    let right = null;
    for (const input of [...this.inputs]) {
      const [a, b] = input.pull(block);
      if (input.isOver) {
        this.inputs.splice(this.inputs.indexOf(input), 1);
        input.isAsleep = true;
        input.isOver = false;
      }
      if (!a) continue;
      if (!left) {
        left = a.slice();
        if (b) right = b.slice();
        continue;
      }
      if (b && !right) right = left.slice();
      for (let i = 0; i < BLOCK; i++) left[i] += a[i];
      if (right) for (let i = 0, c = b ?? a; i < BLOCK; i++) right[i] += c[i];
    }
    this.isOver = !this.inputs.length && !this.targets.some((target) => target === this.card.destination);
    return left ? (right ? [left, right] : [left]) : [];
  }
}
class Gain extends Node {
  gain = new Param(this.card, 1);
  work(block) {
    const sound = this.sum(block);
    const level = this.gain.read(block);
    if (level === 0) return [];
    for (const data of sound)
      if (typeof level === 'number') for (let i = 0; i < BLOCK; i++) data[i] *= level;
      else for (let i = 0; i < BLOCK; i++) data[i] *= level[i];
    return sound;
  }
}
class Filter extends Node {
  type = 'lowpass';
  frequency = new Param(this.card, 350);
  Q = new Param(this.card, 1);
  kept = [new Float64Array(4), new Float64Array(4)];
  tune(pitch) {
    const { rate } = this.card;
    const turn = (2 * Math.PI * Math.min(Math.max(pitch, 1), rate * 0.4999)) / rate;
    const q = this.Q.value;
    const wide = Math.sin(turn) / (2 * (this.type === 'bandpass' ? q : 10 ** (q / 20)));
    const c = Math.cos(turn);
    const b =
      this.type === 'bandpass'
        ? [wide, 0, -wide]
        : this.type === 'highpass'
          ? [(1 + c) / 2, -1 - c, (1 + c) / 2]
          : [(1 - c) / 2, 1 - c, (1 - c) / 2];
    this.set = [...b, -2 * c, 1 - wide].map((x) => x / (1 + wide));
  }
  work(block) {
    const sound = this.sum(block);
    const isRinging = this.kept.some((k) => Math.abs(k[2]) + Math.abs(k[3]) > 1e-7);
    if (!sound.length && !isRinging) return [];
    this.isOver &&= !isRinging;
    if (!sound.length) sound.push(SILENCE.slice());
    if (sound.length === 1 && this.isWide) sound.push(sound[0].slice());
    if (sound.length === 2 && !this.isWide) {
      this.isWide = true;
      this.kept[1].set(this.kept[0]);
    }
    const pitch = this.frequency.read(block);
    for (let from = 0; from < BLOCK; from += 16) {
      if (typeof pitch !== 'number') this.tune(pitch[from]);
      else if (!from && pitch !== this.last) this.tune((this.last = pitch));
      const [b0, b1, b2, a1, a2] = this.set;
      sound.forEach((data, side) => {
        const k = this.kept[side];
        let [x1, x2, y1, y2] = k;
        for (let i = from; i < from + 16; i++) {
          const x = data[i];
          const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
          x2 = x1;
          x1 = x;
          y2 = y1;
          y1 = y;
          data[i] = y;
        }
        k[0] = x1;
        k[1] = x2;
        k[2] = y1;
        k[3] = y2;
      });
    }
    if (typeof pitch !== 'number') this.last = null;
    return sound;
  }
}
class Panner extends Node {
  pan = new Param(this.card, 0);
  work(block) {
    const [a, b] = this.sum(block);
    if (!a) return [];
    const place = this.pan.read(block);
    const [left, right] = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
    for (let i = 0; i < BLOCK; i++) {
      const pan = Math.max(-1, Math.min(1, typeof place === 'number' ? place : place[i]));
      const turn = ((b ? (pan <= 0 ? pan + 1 : pan) : (pan + 1) / 2) * Math.PI) / 2;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      if (!b) [left[i], right[i]] = [a[i] * c, a[i] * s];
      else if (pan <= 0) [left[i], right[i]] = [a[i] + b[i] * c, b[i] * s];
      else [left[i], right[i]] = [a[i] * c, b[i] + a[i] * s];
    }
    return [left, right];
  }
}
/** It gives away what it has kept, and takes in what is new when everybody else is done. So sounds can run round and round in an echo */
class Delay extends Node {
  delayTime = new Param(this.card, 0);
  tape = [0, 1].map(() => new Float32Array(1 << 17));
  work(block) {
    const late = this.delayTime.read(block);
    const size = this.tape[0].length;
    const out = [0, 1].map(() => new Float32Array(BLOCK));
    let most = 0;
    for (let i = 0; i < BLOCK; i++) {
      const place = block * BLOCK + i - (typeof late === 'number' ? late : late[i]) * this.card.rate;
      if (place < 0) continue;
      const k = Math.floor(place);
      for (const side of [0, 1]) {
        const tape = this.tape[side];
        const x = tape[k % size];
        out[side][i] = x + (tape[(k + 1) % size] - x) * (place - k);
        most = Math.max(most, Math.abs(x));
      }
    }
    return most > 1e-8 ? out : [];
  }
  take(block) {
    const [a, b = a] = this.sum(block);
    this.isOver = false;
    const from = (block * BLOCK) % this.tape[0].length;
    this.tape[0].set(a ?? SILENCE, from);
    this.tape[1].set(b ?? SILENCE, from);
  }
}
class Convolver extends Node {
  buffer = null;
  work(block) {
    const [a, b = a] = this.sum(block);
    this.isOver = false;
    this.ring ??= createReverb(this.buffer, BLOCK);
    return this.ring(a, b);
  }
}
class Compressor extends Node {
  threshold = new Param(this.card, -24);
  knee = new Param(this.card, 30);
  ratio = new Param(this.card, 12);
  attack = new Param(this.card, 0.003);
  release = new Param(this.card, 0.25);
  work(block) {
    const [a, b] = this.sum(block);
    this.isOver = false;
    this.press ??= compress(
      this.card.rate,
      Object.fromEntries(['threshold', 'knee', 'ratio', 'attack', 'release'].map((name) => [name, this[name].value])),
    );
    return this.press(a ?? SILENCE, b);
  }
}
/** a wave or a buffer */
class Source extends Node {
  from = Infinity;
  until = Infinity;
  start(at = 0, offset = 0) {
    this.from = Math.max(at, this.card.currentTime);
    this.offset = offset;
  }
  stop(at = 0) {
    this.until = Math.max(at, this.card.currentTime);
  }
  work(block) {
    const { rate } = this.card;
    const first = Math.max(0, Math.ceil(this.from * rate - 1e-6) - block * BLOCK);
    const end = Math.min(BLOCK, Math.ceil(this.until * rate - 1e-6) - block * BLOCK);
    if (end <= 0) this.isOver = true;
    if (first >= BLOCK || end <= 0) return [];
    const data = new Float32Array(BLOCK);
    this.fill(data, first, end, block);
    return [data];
  }
}
class Wave extends Source {
  type = 'sine';
  frequency = new Param(this.card, 440);
  detune = new Param(this.card, 0);
  phase = 0;
  fill(data, first, end, block) {
    const [pitch, cents] = [this.frequency.read(block), this.detune.read(block)];
    const { type } = this;
    for (let i = first; i < end; i++) {
      const c = typeof cents === 'number' ? cents : cents[i];
      const step = ((typeof pitch === 'number' ? pitch : pitch[i]) * (c ? 2 ** (c / 1200) : 1)) / this.card.rate;
      const p = this.phase;
      if (type === 'sine') data[i] = Math.sin(2 * Math.PI * p);
      else if (type === 'triangle') data[i] = p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
      else if (type === 'square') data[i] = GIBBS * ((p < 0.5 ? 1 : -1) + corner(p, step) - corner((p + 0.5) % 1, step));
      else data[i] = GIBBS * (2 * ((p + 0.5) % 1) - 1 - corner((p + 0.5) % 1, step));
      this.phase = (((p + step) % 1) + 1) % 1;
    }
  }
}
/** rounds off a jump, or everything above half the sample rate would come back as wrong notes */
function corner(p, step) {
  const d = Math.abs(step);
  if (p < d) return 2 * (p / d) - (p / d) ** 2 - 1;
  if (p > 1 - d) return ((p - 1) / d) ** 2 + 2 * ((p - 1) / d) + 1;
  return 0;
}
class Tape extends Source {
  buffer = null;
  loop = false;
  playbackRate = new Param(this.card, 1);
  place = null;
  fill(data, first, end, block) {
    const speed = this.playbackRate.read(block);
    const samples = this.buffer.getChannelData(0);
    const count = samples.length;
    const step = this.buffer.sampleRate / this.card.rate;
    this.place ??= this.offset * this.buffer.sampleRate;
    for (let i = first; i < end; i++) {
      if (this.place >= count) {
        if (!this.loop) return void (this.isOver = true);
        this.place %= count;
      }
      const k = Math.floor(this.place);
      const x = samples[k];
      const next = k + 1 < count ? samples[k + 1] : this.loop ? samples[0] : 0;
      data[i] = x + (next - x) * (this.place - k);
      this.place += step * (typeof speed === 'number' ? speed : speed[i]);
    }
  }
}

/** the part of a BaseAudioContext that the game uses. rate: samples a second */
export function createEarCard(rate = 44100) {
  const delays = [];
  let block = 0;
  const card = {
    rate,
    sampleRate: rate,
    state: 'running',
    get currentTime() {
      return (block * BLOCK) / rate;
    },
    createGain: () => new Gain(card),
    createBiquadFilter: () => new Filter(card),
    createStereoPanner: () => new Panner(card),
    createDynamicsCompressor: () => new Compressor(card),
    createOscillator: () => new Wave(card),
    createBufferSource: () => new Tape(card),
    createDelay: () => delays[delays.push(new Delay(card)) - 1],
    createConvolver: () => new Convolver(card),
    createBuffer(sides, length, sampleRate) {
      const data = Array.from({ length: sides }, () => new Float32Array(length));
      return {
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: (c) => data[c],
        copyToChannel: (samples, c) => data[c].set(samples),
      };
    },
    /** Plays for so many seconds. steps: [seconds, action], in the order of time @returns {Float32Array[]} left and right */
    play(seconds, steps = []) {
      const blocks = Math.ceil((seconds * rate) / BLOCK);
      const out = [0, 1].map(() => new Float32Array(blocks * BLOCK));
      let next = 0;
      for (block = 0; block < blocks; block++) {
        while (next < steps.length && steps[next][0] <= card.currentTime + 1e-9) steps[next++][1]();
        const [a, b = a] = card.destination.sum(block);
        for (const delay of delays) delay.take(block);
        if (!a) continue;
        out[0].set(a, block * BLOCK);
        out[1].set(b, block * BLOCK);
      }
      return out;
    },
  };
  card.destination = new Node(card);
  return card;
}

/** one filter over all samples, in place */
function run(samples, [b0, b1, b2], [a1, a2]) {
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    samples[i] = y;
  }
}
/** the weight that the ear gives to each pitch, as in the standard BS.1770: two filters after each other, worked out for this rate */
function weigh(samples, rate) {
  let [k, q] = [Math.tan((Math.PI * 1681.974450955533) / rate), 0.7071752369554196];
  const [high, middle] = [10 ** (3.999843853973347 / 20), 10 ** ((3.999843853973347 / 20) * 0.4996667741545416)];
  let all = 1 + k / q + k * k;
  run(
    samples,
    [high + (middle * k) / q + k * k, 2 * (k * k - high), high - (middle * k) / q + k * k].map((x) => x / all),
    [2 * (k * k - 1), 1 - k / q + k * k].map((x) => x / all),
  );
  [k, q] = [Math.tan((Math.PI * 38.13547087602444) / rate), 0.5003270373238773];
  all = 1 + k / q + k * k;
  run(
    samples,
    [1, -2, 1],
    [2 * (k * k - 1), 1 - k / q + k * k].map((x) => x / all),
  );
}
/** what is left of it on the loudspeaker of a phone: next to nothing below this pitch, see research/sound.md */
export function onPhone(sides, rate = 44100, pitch = 250) {
  const k = Math.tan((Math.PI * pitch) / rate);
  const all = 1 + Math.SQRT2 * k + k * k;
  return sides.map((side) => {
    const samples = Float64Array.from(side);
    for (let i = 0; i < 2; i++)
      run(
        samples,
        [1, -2, 1].map((x) => x / all),
        [2 * (k * k - 1), 1 - Math.SQRT2 * k + k * k].map((x) => x / all),
      );
    return samples;
  });
}
/** How loud it is in its loudest moment, in LUFS. seconds: how long a moment is. from: the seconds before that do not count */
export function loudest([left, right], rate = 44100, { seconds = 0.4, from = 0 } = {}) {
  const energy = new Float64Array(left.length + 1);
  const sides = [left, right].map((side) => Float64Array.from(side));
  for (const side of sides) weigh(side, rate);
  for (let i = 0; i < left.length; i++) energy[i + 1] = energy[i] + sides[0][i] ** 2 + sides[1][i] ** 2;
  const count = Math.round(seconds * rate);
  let most = 1e-12;
  for (let i = Math.round(from * rate); i + count <= left.length; i += 64) most = Math.max(most, (energy[i + count] - energy[i]) / count);
  return -0.691 + 10 * Math.log10(most);
}
export const peakOf = (sides) => sides.reduce((most, side) => side.reduce((a, x) => Math.max(a, Math.abs(x)), most), 0);
