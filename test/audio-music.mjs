// Plays an hour of every piece on a sound card made of cardboard: nothing may break, the kicks must stay in order,
// and there may never be more notes at once than a phone can take.
import { createEngine } from '../src/audio/engine.js';
import { createMusic } from '../src/audio/music.js';
import { PIECES } from '../src/audio/pieces.js';

const problems = [];
const check = (x) => Number.isFinite(x) || problems.push('broken number ' + x);
let nodes = [];
const param = (value = 0) => ({
  value,
  setValueAtTime: (v, t) => (check(v), check(t)),
  linearRampToValueAtTime: (v, t) => (check(v), check(t)),
  exponentialRampToValueAtTime: (v, t) => (check(v), check(t), v > 0 || problems.push('exponential ramp to ' + v)),
  setTargetAtTime: (v, t, k) => (check(v), check(t), check(k)),
  cancelScheduledValues: check,
});
function cardboard() {
  const context = { currentTime: 0, sampleRate: 3000, destination: {} };
  const node = (names) => () => {
    const made = {
      connect: () => made,
      disconnect() {},
      start: (t = 0) => ((made.from = t), nodes.push(made)),
      stop: (t) => (made.until = t),
    };
    names.forEach((name) => (made[name] = param()));
    return made;
  };
  Object.assign(context, {
    createGain: node(['gain']),
    createBiquadFilter: node(['frequency', 'Q', 'gain']),
    createStereoPanner: node(['pan']),
    createDelay: node(['delayTime']),
    createDynamicsCompressor: node(['threshold', 'knee', 'ratio', 'attack', 'release']),
    createConvolver: node([]),
    createOscillator: node(['frequency', 'detune']),
    createBufferSource: node(['playbackRate']),
    createBuffer: (_, length) => ({ getChannelData: () => new Float32Array(length), copyToChannel() {} }),
  });
  return context;
}

for (const id of Object.keys(PIECES)) {
  nodes = [];
  const context = cardboard();
  const music = createMusic(createEngine(context), id, { seed: 5 });
  const moods = ['drift', 'travel', 'near', 'travel', 'finale'];
  let most = 0;
  let kicks = 0;
  let last = -1;
  for (let minute = 0; minute < 60; minute++) {
    music.mood(moods[minute % moods.length]);
    music.layers(Math.min(6, minute >> 1));
    if (minute % 4 === 0) music.motif(minute);
    for (let t = 0; t < 60; t += 0.2) {
      context.currentTime = minute * 60 + t;
      music.schedule(context.currentTime + 0.22);
      while (music.kicks.length && music.kicks[0] <= context.currentTime) {
        const kick = music.kicks.shift();
        if (kick < last - 0.001) problems.push(`${id}: kicks out of order`);
        last = kick;
        kicks++;
      }
      nodes = nodes.filter((n) => !n.until || n.until > context.currentTime);
      most = Math.max(most, nodes.length);
    }
  }
  if (most > 170) problems.push(`${id}: ${most} notes at once`);
  if (kicks < 1500) problems.push(`${id}: only ${kicks} kicks in an hour`);
  console.log(`${id}: an hour, ${kicks} kicks, at most ${most} oscillators and noises at once`);
}
console.log(problems.length ? [...new Set(problems)].slice(0, 12).join('\n') : 'ok');
process.exit(problems.length ? 1 : 0);
