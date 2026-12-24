// The sound desk: where everything is mixed, the deep water around it, and small tools to build sounds with.
// Works on a running AudioContext and on an OfflineAudioContext, so tests can render what the player would hear.
import { clamp, exp, max, min, PI, sin } from '../core/math.js';
import { createRandom } from '../core/random.js';

export const hertz = (note) => 440 * 2 ** ((note - 69) / 12);

/** light: fewer voices and a shorter reverb, for phones */
export function createEngine(context, { light = false } = {}) {
  const random = createRandom(7);
  const { sampleRate } = context;

  const gain = (value, ...targets) => {
    const node = context.createGain();
    node.gain.value = value;
    targets.forEach((target) => node.connect(target));
    return node;
  };
  const filter = (type, frequency, q, target) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    if (target) node.connect(target);
    return node;
  };
  /** place: -1 left, 1 right */
  const panner = (place, target) => {
    if (!context.createStereoPanner) return gain(1, target);
    const node = context.createStereoPanner();
    node.pan.value = place;
    node.connect(target);
    return node;
  };
  const delay = (seconds, target, longest = 1) => {
    const node = context.createDelay(longest);
    node.delayTime.value = seconds;
    if (target) node.connect(target);
    return node;
  };
  const press = ({ threshold, knee, ratio, attack, release }, target) => {
    const node = context.createDynamicsCompressor();
    Object.entries({ threshold, knee, ratio, attack, release }).forEach(([key, value]) => (node[key].value = value));
    node.connect(target);
    return node;
  };

  /* the way out: everything -> glue -> limiter -> loudspeaker */
  const limiter = press({ threshold: -4, knee: 3, ratio: 20, attack: 0.002, release: 0.09 }, gain(0.62, context.destination));
  const glue = press({ threshold: -15, knee: 12, ratio: 2.5, attack: 0.012, release: 0.25 }, limiter);
  const master = gain(1, glue);
  const water = filter('lowpass', 18000, 0.7, master); // closes when you swim inside a cloud of gas
  const effects = gain(0.9, master); // what you do yourself is heard through your own body and stays clear
  const voices = gain(1, water);
  const aside = gain(1, water); // the music steps aside while an animal speaks
  const music = gain(0.5, aside);

  /* noise to filter waves, wind and drums from */
  const noise = context.createBuffer(1, (sampleRate * 2.3) | 0, sampleRate);
  {
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  }

  /* deep water: a few late echoes from far away layers, then a long tail that turns dark, because water swallows high notes first */
  const deepWater = () => {
    const seconds = light ? 2.6 : 4.8;
    const length = (sampleRate * seconds) | 0;
    const buffer = context.createBuffer(2, length, sampleRate);
    const source = noise.getChannelData(0);
    for (let side = 0; side < 2; side++) {
      const data = buffer.getChannelData(side);
      let a = 0;
      let b = 0;
      let open = 0;
      let loud = 0;
      for (let i = 0; i < length; i++) {
        if (i % 64 === 0) {
          const t = i / length;
          open = 0.42 * exp(-t * 5.2) + 0.03;
          loud = (1 - t) ** 3.2 * min(1, i / 700) * (1 + 1.6 * exp(-t * 26));
        }
        a += (source[(i * 7 + side * 31337) % source.length] - a) * open;
        b += (a - b) * open;
        data[i] = b * loud;
      }
      for (let k = 0; k < 7; k++) {
        const at = ((0.045 + 0.06 * k + random.span(0, 0.05)) * sampleRate) | 0;
        const strength = (k % 2 ? -1 : 1) * 0.06 * 0.74 ** k;
        for (let i = 0; i < 90; i++) if (at + i < length) data[at + i] += strength * sin((PI * i) / 90);
      }
    }
    return buffer;
  };
  const room = context.createConvolver();
  room.buffer = deepWater();
  room.connect(gain(0.9, water));
  const reverb = gain(1, room);

  /* an echo that bounces from left to right */
  const echo = gain(1);
  const echoes = { first: delay(0.3, panner(-0.65, gain(0.5, water)), 2), second: delay(0.3, panner(0.65, gain(0.5, water)), 2) };
  {
    const dull = filter('lowpass', 3000, 0.3, echoes.first);
    echo.connect(dull);
    echoes.first.connect(echoes.second);
    echoes.second.connect(gain(0.38, dull));
    echoes.second.connect(gain(0.22, reverb));
  }

  /** plays a buffer once or in a loop */
  const play = (buffer, { at = context.currentTime, to, speed = 1, loop = false, from = 0, seconds } = {}) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = speed;
    source.connect(to);
    source.start(at, from);
    if (seconds) source.stop(at + seconds);
    return source;
  };
  const bufferOf = (samples, rate) => {
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  };

  /**
   * A burst of filtered noise. shape: [[time, level], ...] in seconds after the start, times ascending.
   * Returns the filter, so that its frequency can move
   */
  const hiss = ({ at, shape, type = 'bandpass', pitch, q = 0.7, to, sweep }) => {
    const level = context.createGain();
    const end = shape.at(-1)[0];
    level.gain.setValueAtTime(0, at);
    shape.forEach(([time, value]) => level.gain.linearRampToValueAtTime(value, at + max(time, 0.001)));
    (Array.isArray(to) ? to : [to]).forEach((target) => level.connect(target));
    const color = filter(type, pitch, q, level);
    if (sweep) {
      color.frequency.setValueAtTime(pitch, at);
      sweep.forEach(([time, value]) => color.frequency.exponentialRampToValueAtTime(value, at + time));
    }
    play(noise, { at, to: color, from: random.span(0, 0.2), loop: end > 1.9, seconds: end + 0.03 });
    return color;
  };
  /** a round, falling thud */
  const thud = ({ at, from, to: low, seconds, level, target }) => {
    const swing = context.createOscillator();
    const loud = context.createGain();
    swing.frequency.setValueAtTime(from, at);
    swing.frequency.exponentialRampToValueAtTime(low, at + seconds * 0.45);
    loud.gain.setValueAtTime(level, at);
    loud.gain.exponentialRampToValueAtTime(0.0008, at + seconds);
    swing.connect(loud);
    (Array.isArray(target) ? target : [target]).forEach((t) => loud.connect(t));
    swing.start(at);
    swing.stop(at + seconds + 0.02);
  };

  /* No more sounds than the machine can take: when all places are taken, the quietest one has to go */
  const places = light ? 10 : 22;
  let sounding = [];
  const admit = ({ loud, until, stop }) => {
    sounding = sounding.filter((s) => s.until > context.currentTime);
    if (sounding.length >= places) {
      const quietest = sounding.reduce((a, b) => (b.loud < a.loud ? b : a));
      if (quietest.loud >= loud) return false;
      quietest.stop();
      sounding.splice(sounding.indexOf(quietest), 1);
    }
    sounding.push({ loud, until, stop });
    return true;
  };

  let presence = 0; // how strongly an animal is speaking right now, 0..1
  return {
    context,
    light,
    random,
    noise,
    gain,
    filter,
    panner,
    delay,
    play,
    bufferOf,
    hiss,
    thud,
    admit,
    out: { music, voices, effects, reverb, echo, water },
    get now() {
      return context.currentTime;
    },
    get voicesSounding() {
      return sounding.length;
    },
    /** the echo follows the beat of the music */
    setEcho(seconds) {
      echoes.first.delayTime.value = echoes.second.delayTime.value = seconds;
    },
    /** 0 silent, 1 as loud as it should be */
    setVolume(value, seconds = 0.12) {
      master.gain.setTargetAtTime(value, context.currentTime, seconds / 3);
    },
    /** the muffled world inside a cloud of gas */
    muffle(on) {
      water.frequency.setTargetAtTime(on ? 460 : 18000, context.currentTime, on ? 0.08 : 0.12);
    },
    /** tells the music how strongly an animal is heard. Call it with every new sound, tick() lets it fade */
    speaking(strength) {
      presence = max(presence, clamp(strength));
    },
    tick(dt) {
      aside.gain.setTargetAtTime(1 - 0.45 * presence, context.currentTime, 0.14);
      presence *= exp(-dt / 0.55);
    },
  };
}
