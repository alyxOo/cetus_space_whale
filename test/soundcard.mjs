// A sound card made of cardboard, for tests in Node. It plays nothing, but it knows what would be heard,
// and it refuses whatever a browser refuses: numbers that are none, times before zero, nodes that are missing or started twice.
const refuse = (what) => {
  throw new Error('the sound card refuses ' + what);
};
const number = (x) => (Number.isFinite(x) ? x : refuse(`the number ${x}`));
const time = (t) => (number(t) >= 0 ? t : refuse(`the time ${t}`));

/** something that can be turned while it sounds */
class Param {
  lowest = Infinity; // of all values that anybody has asked for
  plan = []; // what was asked for and when, [seconds, value] in the order of time
  constructor(value, most = Infinity) {
    this.now = this.goal = value; // goal: what was asked for last
    this.most = most;
  }
  ask(x) {
    if (number(x) > this.most) refuse(`${x}, it can only take ${this.most}`);
    this.lowest = Math.min(this.lowest, x);
    this.goal = x;
  }
  get value() {
    return this.now;
  }
  set value(x) {
    this.ask(x);
    this.now = x;
  }
  askAt(x, t) {
    this.ask(x);
    const { plan } = this;
    let i = plan.length;
    while (i > 0 && plan[i - 1][0] > time(t)) i--;
    plan.splice(i, 0, [t, x]);
  }
  /** where it is or where it is going at that time */
  goalAt(t) {
    return this.plan.findLast(([at]) => at <= t)?.[1] ?? this.now;
  }
  setValueAtTime(x, t) {
    this.askAt(x, t);
  }
  linearRampToValueAtTime(x, t) {
    this.askAt(x, t);
  }
  exponentialRampToValueAtTime(x, t) {
    if (x === 0) refuse('a curve that would never get to 0');
    this.askAt(x, t);
  }
  setTargetAtTime(x, t, slow) {
    this.askAt(x, t);
    time(slow);
  }
  cancelScheduledValues(t) {
    while (this.plan.at(-1)?.[0] >= time(t)) this.plan.pop();
  }
}

class Node {
  targets = []; // the nodes that hear it
  /** params: its usual values. types: the words it knows, the first one is the usual one */
  constructor(params = {}, types = []) {
    for (const [name, value] of Object.entries(params)) this[name] = new Param(value);
    this.types = types;
    this.word = types[0];
  }
  get type() {
    return this.word;
  }
  set type(word) {
    this.word = this.types.includes(word) ? word : refuse(`the type ${word}`); // a browser goes on with the old one and says nothing
  }
  connect(target) {
    if (!(target instanceof Node || target instanceof Param)) refuse(`a connection to ${target}`);
    if (target instanceof Node) this.targets.push(target);
    return target;
  }
  disconnect() {}
}

/** a wave or a buffer */
class Source extends Node {
  buffer = null;
  loop = false;
  from = null;
  stopped = Infinity;
  constructor(card, sources, params, types) {
    super(params, types);
    Object.assign(this, { card, sources });
  }
  start(at = 0, offset = 0) {
    if (this.from !== null) refuse('to start a sound twice');
    if (!this.buffer && !this.types.length) refuse('to play nothing');
    this.from = Math.max(time(at), this.card.currentTime);
    time(offset);
    this.sources.push(this);
  }
  stop(at = 0) {
    if (this.from === null) refuse('to stop a sound that was never started');
    this.stopped = Math.max(time(at), this.card.currentTime);
  }
  /** when it will be over */
  get until() {
    if (!this.buffer || this.loop) return this.stopped;
    return Math.min(this.stopped, this.from + this.buffer.duration / Math.min(1, this.playbackRate.lowest));
  }
}

/** sampleRate: a low one saves time, because nobody listens */
export function createSoundCard({ sampleRate = 3000 } = {}) {
  const sources = [];
  const gains = [];
  const filters = [];
  const panners = [];
  const card = {
    currentTime: 0,
    sampleRate,
    state: 'suspended',
    destination: new Node(),
    createGain() {
      gains.push(new Node({ gain: 1 }));
      return gains.at(-1);
    },
    createStereoPanner() {
      panners.push(new Node({ pan: 0 }));
      return panners.at(-1);
    },
    createDelay: (longest = 1) => Object.assign(new Node(), { delayTime: new Param(0, longest) }),
    createBiquadFilter() {
      filters.push(new Node({ frequency: 350, Q: 1, gain: 0 }, ['lowpass', 'highpass', 'bandpass', 'notch', 'peaking']));
      return filters.at(-1);
    },
    createDynamicsCompressor: () => new Node({ threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }),
    createConvolver: () => Object.assign(new Node(), { buffer: null }),
    createOscillator: () => new Source(card, sources, { frequency: 440, detune: 0 }, ['sine', 'square', 'sawtooth', 'triangle']),
    createBufferSource: () => new Source(card, sources, { playbackRate: 1 }),
    createBuffer(channels, length, rate) {
      if (!(channels >= 1 && length >= 1 && rate >= 1)) refuse(`a buffer of ${length} samples`);
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { duration: length / rate, getChannelData: (c) => data[c], copyToChannel: (samples, c) => data[c].set(samples) };
    },
    resume: async () => (card.state = 'running'),
    suspend: async () => (card.state = 'suspended'),

    /** everything that was started and has not been counted out by sounding() */
    sources,
    gains,
    filters,
    panners,
    /** how many sounds are heard now or planned already */
    sounding() {
      const left = sources.filter((source) => source.until > card.currentTime);
      sources.splice(0, sources.length, ...left);
      return sources.length;
    },
    /** does a sound find its way to the loudspeaker? closed: the nodes that let nothing through */
    isHeard(node, closed = new Set(), seen = new Set()) {
      if (node === card.destination) return true;
      if (seen.has(node) || closed.has(node)) return false;
      seen.add(node);
      return node.targets.some((target) => card.isHeard(target, closed, seen));
    },
    /** how many of them nobody has told to stop */
    endless: () => sources.filter((source) => source.until === Infinity).length,
  };
  return card;
}
