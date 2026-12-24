// Everything that is neither music nor voice: eating, breathing, splashing, gates, and the hum of strange places.
import { clamp, exp, floor, log, max, min, PI, sin } from '../core/math.js';
import { clicks, createStrip, finish, pulses, rush, tone } from './synth.js';

// How each animal breathes out: seconds, pitch of the rush in Hz, strength. The larger the animal, the longer and deeper
const BREATH = {
  humpback: [1.0, 430, 0.5],
  bluewhale: [1.7, 270, 0.6],
  spermwhale: [1.15, 360, 0.5],
  orca: [0.6, 760, 0.42],
  dolphin: [0.27, 1500, 0.3],
  narwhal: [0.45, 950, 0.32],
};
/** size of a mouthful, 1 is the humpback */
const MOUTH = {
  humpback: 1,
  bluewhale: 1.5,
  spermwhale: 0.8,
  orca: 0.5,
  dolphin: 0.3,
  narwhal: 0.35,
  whaleshark: 0.9,
  hammerhead: 0.35,
  manta: 0.6,
};

export function createSounds(engine, currentMusic) {
  const { context, random, gain, filter, panner, play, bufferOf, hiss, thud, noise, out } = engine;
  const wet = [out.effects, gain(0.45, out.reverb)];
  const shelf = {};
  /** paints a sound once and keeps it */
  const painted = (name, seconds, rate, paint, level = 0.2) => {
    if (!shelf[name]) {
      const strip = createStrip(seconds, rate);
      paint(strip);
      finish(strip, level, 0.002);
      shelf[name] = bufferOf(strip.samples, rate);
    }
    return shelf[name];
  };
  const hertz = (note) => 440 * 2 ** ((note - 69) / 12);
  /** a short soft tone for krill, gates and fanfares */
  const ping = (at, note, seconds, level, { type = 'sine', bright = 6000, slide = 0, targets = wet, bend = 0.02 } = {}) => {
    const swing = context.createOscillator();
    const loud = context.createGain();
    swing.type = type;
    swing.frequency.setValueAtTime(hertz(note - slide), at);
    if (slide) swing.frequency.setTargetAtTime(hertz(note), at, bend);
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(level, at + 0.006);
    loud.gain.setTargetAtTime(0, at + seconds * 0.35, seconds * 0.3);
    swing.connect(filter('lowpass', bright, 0.5, loud));
    targets.forEach((target) => loud.connect(target));
    swing.start(at);
    swing.stop(at + seconds * 2.4 + 0.05);
  };
  /** a warm brass-like chord */
  const brass = (at, notes, seconds, level) => {
    const loud = context.createGain();
    loud.gain.setValueAtTime(0, at);
    loud.gain.linearRampToValueAtTime(level, at + 0.05);
    loud.gain.setTargetAtTime(level * 0.6, at + 0.05, 0.4);
    loud.gain.setTargetAtTime(0, at + seconds, 0.3);
    const color = filter('lowpass', 700, 0.8, loud);
    color.frequency.setValueAtTime(600, at);
    color.frequency.linearRampToValueAtTime(3400, at + 0.18);
    color.frequency.setTargetAtTime(900, at + 0.2, seconds * 0.6);
    loud.connect(out.effects);
    loud.connect(gain(0.6, out.reverb));
    loud.connect(gain(0.25, out.echo));
    for (const note of notes)
      for (const cents of [-9, 9]) {
        const swing = context.createOscillator();
        swing.type = 'sawtooth';
        swing.frequency.value = hertz(note);
        swing.detune.value = cents;
        swing.connect(color);
        swing.start(at);
        swing.stop(at + seconds + 2);
      }
  };
  const bubbles = (at, count, spread, level) => {
    for (let i = 0; i < count; i++)
      ping(at + random() * spread, random.span(58, 84), random.span(0.03, 0.08), level * random.span(0.4, 1), {
        slide: random.span(4, 10),
        bend: 0.025,
      });
  };

  /* wind of your own speed */
  const windColor = filter('bandpass', 300, 0.7, gain(0, out.effects));
  const wind = gain(0, out.effects);
  windColor.disconnect();
  windColor.connect(wind);
  play(noise, { to: windColor, loop: true });
  /* water through an open mouth */
  const flow = gain(0, out.effects);
  play(noise, { to: filter('bandpass', 620, 0.8, flow), loop: true, speed: 0.8 });
  play(noise, { to: filter('highpass', 3800, 0.5, gain(0.22, flow)), loop: true, speed: 1.1 });

  /* places that hum. Each is built when you first come near and runs quietly from then on */
  const places = {};
  const builders = {
    /** the lowest, slowest sound of all, with a voice in it that is none */
    blackhole(to) {
      for (const [pitch, level] of [
        [36.7, 0.7],
        [37.1, 0.7],
        [55.2, 0.42],
        [73.6, 0.3],
        [110.3, 0.14],
      ]) {
        const swing = context.createOscillator();
        swing.type = 'triangle';
        swing.frequency.value = pitch;
        const wobble = context.createOscillator();
        wobble.frequency.value = 0.05 + random() * 0.09;
        wobble.connect(gain(pitch * 0.018, swing.frequency));
        swing.connect(gain(level, to));
        swing.start();
        wobble.start();
      }
      const moan = filter('bandpass', 190, 9, gain(2.2, to));
      const drift = context.createOscillator();
      drift.frequency.value = 0.07;
      drift.connect(gain(60, moan.frequency));
      drift.start();
      play(noise, { to: moan, loop: true, speed: 0.5 });
    },
    /** gas racing round a giant */
    wind(to) {
      for (const [pitch, q, level, speed] of [
        [260, 1.2, 1, 0.11],
        [640, 6, 0.7, 0.17],
        [1240, 11, 0.4, 0.07],
      ]) {
        const color = filter('bandpass', pitch, q, gain(level, to));
        const drift = context.createOscillator();
        drift.frequency.value = speed;
        drift.connect(gain(pitch * 0.42, color.frequency));
        drift.start();
        play(noise, { to: color, loop: true, speed: 0.7 });
      }
    },
    /** Ice that cracks: in a sheet of ice high notes run ahead of the low ones, so every crack falls like a drop of light */
    ice(to) {
      const cracks = painted('ice', 9, 24000, (strip) => {
        let at = 0.2;
        while (at < 8.6) {
          const seconds = random.span(0.05, 0.16);
          const top = random.span(3200, 6200);
          const loud = random.span(0.15, 1) ** 2;
          tone(strip, {
            at,
            seconds,
            pitch: (u) => 260 + (top - 260) * exp(-u * 5),
            level: (u) => loud * (1 - u) ** 2 * min(1, u * 60),
            overtones: [1, 0.3, 0.12],
          });
          at += random() < 0.35 ? random.span(0.04, 0.12) : random.span(0.3, 1.5);
        }
        rush(strip, { seconds: 9, level: () => 0.02, low: 300, high: 1800, random });
      });
      play(cracks, { to: gain(1.4, to), loop: true });
    },
    /** a star boils */
    star(to) {
      play(noise, { to: filter('lowpass', 150, 0.8, gain(2.4, to)), loop: true, speed: 0.4 });
      const crackle = painted('crackle', 5, 24000, (strip) => {
        const list = [];
        for (let t = 0; t < 4.9; t += random() * 0.09) list.push({ at: t, level: random() ** 5 });
        clicks(
          strip,
          [
            { pitch: 1500, decay: 0.0012, level: 1 },
            { pitch: 420, decay: 0.004, level: 0.5 },
          ],
          list,
        );
      });
      play(crackle, { to: gain(0.5, to), loop: true });
    },
    /** the thin singing of a spinning magnet */
    pulsar(to) {
      for (const [pitch, beat] of [
        [523, 0.71],
        [784, 1.07],
        [1046, 1.43],
      ]) {
        const swing = context.createOscillator();
        swing.frequency.value = pitch;
        const breathing = context.createOscillator();
        breathing.frequency.value = beat;
        const level = gain(0.12, to);
        breathing.connect(gain(0.11, level.gain));
        swing.connect(level);
        swing.start();
        breathing.start();
      }
    },
  };
  const PLACE_LEVEL = { blackhole: 0.3, wind: 0.34, ice: 0.3, star: 0.3, pulsar: 0.1 };

  let krillRun = 0;
  let lastKrill = -9;
  return {
    /* ---------- eating ---------- */
    /** a lunge: tons of water rush into the throat pouch */
    gulp(species = 'humpback') {
      const at = context.currentTime;
      const size = MOUTH[species];
      const seconds = 0.7 + size * 0.8;
      thud({ at: at + 0.05, from: 120 / size ** 0.4, to: 30 / size ** 0.3, seconds: seconds * 1.1, level: 0.75, target: wet });
      hiss({
        at,
        shape: [
          [0.12, 0.34],
          [seconds * 0.5, 0.42],
          [seconds, 0],
        ],
        type: 'lowpass',
        pitch: 260,
        q: 1.2,
        to: wet,
        sweep: [
          [seconds * 0.35, 1700 / size ** 0.5],
          [seconds, 190],
        ],
      });
      hiss({
        at: at + 0.1,
        shape: [
          [seconds * 0.3, 0.09],
          [seconds * 1.2, 0],
        ],
        pitch: 2600,
        q: 0.6,
        to: wet,
      });
      bubbles(at + seconds * 0.5, 9, seconds * 0.8, 0.05);
    },
    /** water pressed out through the baleen: thousands of bristles, then the last drops */
    strain(species = 'humpback') {
      const at = context.currentTime;
      const size = MOUTH[species];
      const bristles = painted(
        'bristles',
        2.6,
        24000,
        (strip) => {
          const arc = (u) => sin(PI * min(1, u * 1.15)) ** 0.8;
          pulses(strip, {
            seconds: 2.5,
            pulseRate: (u) => 85 + 130 * arc(u),
            level: (u) => 0.5 * arc(u),
            body: [
              { pitch: 3300, decay: 0.0009, level: 1 },
              { pitch: 5600, decay: 0.0006, level: 0.8 },
              { pitch: 1700, decay: 0.0015, level: 0.5 },
            ],
            jitter: 0.5,
            shimmer: 0.8,
            random,
          });
          rush(strip, { seconds: 2.5, level: (u) => 0.5 * arc(u), low: 1500, high: (u) => 7500 - 3500 * u, random });
        },
        0.12,
      );
      play(bristles, { at, to: gain(0.75, ...wet), speed: 1 / size ** 0.35 });
      bubbles(at + 1.5, 7, 1.3, 0.035);
    },
    /** jaws that clap */
    snap(species = 'dolphin') {
      const at = context.currentTime;
      const size = MOUTH[species];
      const clap = painted(
        'clap',
        0.09,
        44100,
        (strip) =>
          clicks(
            strip,
            [
              { pitch: 980, decay: 0.0035, level: 1 },
              { pitch: 2350, decay: 0.0018, level: 0.9 },
              { pitch: 5200, decay: 0.0007, level: 0.5 },
            ],
            [
              { at: 0.001, level: 1 },
              { at: 0.013, level: 0.55 },
            ],
          ),
        0.3,
      );
      play(clap, { at, to: gain(0.42, ...wet), speed: 0.75 + 0.35 / size ** 0.4 });
      thud({ at, from: 150, to: 62, seconds: 0.1, level: 0.24, target: wet });
    },
    /** prey that disappears with a plop */
    suck() {
      const at = context.currentTime;
      hiss({
        at,
        shape: [
          [0.13, 0.22],
          [0.16, 0],
        ],
        pitch: 500,
        q: 1.1,
        to: wet,
        sweep: [[0.15, 1900]],
      });
      ping(at + 0.14, 74, 0.07, 0.3, { slide: 14, bend: 0.018 });
    },
    /** water that runs through an open mouth, 0..1. Call it in every frame */
    filterRush(amount) {
      flow.gain.setTargetAtTime(0.09 * clamp(amount), context.currentTime, 0.15);
    },
    /** One krill. Quick ones after each other climb a scale that fits the music */
    blip() {
      const at = context.currentTime;
      if (at - lastKrill < 0.05) return;
      if (at - lastKrill > 1.6) krillRun = 0;
      lastKrill = at;
      const music = currentMusic();
      const note = music ? music.sweet((krillRun < 11 ? krillRun : 5 + (krillRun % 7)) - 2) : 72;
      krillRun++;
      ping(at, note, 0.16, 0.085, { targets: [...wet, out.echo] });
      ping(at, note + 12, 0.06, 0.03, { type: 'triangle' });
    },

    /* ---------- breathing and water ---------- */
    /** the blow: a burst of air, then a deep breath in. Fish have none */
    blow(species = 'humpback', { distance = 0, pan = 0, strength = 1 } = {}) {
      const breath = BREATH[species];
      if (!breath) return;
      const [seconds, pitch, level] = breath;
      const loud = (level * strength) / (1 + distance / 60);
      if (loud < 0.01) return;
      const at = context.currentTime;
      const place = panner(clamp(pan, -0.9, 0.9), distance ? out.voices : out.effects);
      const to = [filter('lowpass', 900 + 15000 * exp(-distance / 300), 0.5, place), gain(0.4, out.reverb)];
      hiss({
        at,
        shape: [
          [0.025, loud],
          [seconds * 0.35, loud * 0.6],
          [seconds, 0],
        ],
        pitch: pitch * 1.9,
        q: 0.55,
        to,
        sweep: [[seconds, pitch * 0.9]],
      });
      hiss({
        at,
        shape: [
          [0.02, loud * 0.35],
          [seconds * 0.6, 0],
        ],
        type: 'highpass',
        pitch: 3600,
        q: 0.4,
        to,
      });
      hiss({
        at: at + 0.01,
        shape: [
          [0.05, loud * 0.5],
          [seconds * 0.8, 0],
        ],
        pitch: pitch * 3.1,
        q: 7,
        to,
        sweep: [[seconds * 0.8, pitch * 2.5]],
      });
      const inward = at + seconds + 0.14;
      hiss({
        at: inward,
        shape: [
          [seconds * 0.3, loud * 0.32],
          [seconds * 0.62, loud * 0.2],
          [seconds * 0.7, 0],
        ],
        pitch: pitch * 1.5,
        q: 1.8,
        to,
        sweep: [[seconds * 0.65, pitch * 2.6]],
      });
    },
    /** out of a cloud (up) or into it */
    splash(strength = 1, up = false) {
      const at = context.currentTime;
      const power = clamp(strength, 0.25, 1);
      const seconds = 0.9 + power;
      hiss({
        at,
        shape: [
          [0.01, 0.42 * power],
          [seconds * 0.3, 0.14 * power],
          [seconds, 0],
        ],
        type: 'lowpass',
        pitch: up ? 900 : 5200,
        q: 0.5,
        to: wet,
        sweep: [[0.5, up ? 7000 : 340]],
      });
      thud({ at, from: 95, to: 31, seconds: 1, level: 0.7 * power, target: wet });
      if (up) bubbles(at + 0.2, 8, 0.9, 0.04);
    },
    roll() {
      hiss({
        at: context.currentTime,
        shape: [
          [0.55, 0.17],
          [1.65, 0],
        ],
        pitch: 240,
        q: 1.1,
        to: wet,
        sweep: [
          [0.7, 1300],
          [1.6, 260],
        ],
      });
    },
    bump() {
      const at = context.currentTime;
      thud({ at, from: 190, to: 60, seconds: 0.22, level: 0.5, target: wet });
      hiss({
        at,
        shape: [
          [0.002, 0.22],
          [0.12, 0],
        ],
        pitch: 900,
        q: 1,
        to: wet,
      });
    },
    /** v in units a second. The faster, the brighter */
    speed(v) {
      const fast = clamp(log(max(v, 30) / 30) / log(90));
      wind.gain.setTargetAtTime(0.085 * fast ** 1.6, context.currentTime, 0.2);
      windColor.frequency.setTargetAtTime(230 + 1100 * fast ** 1.5, context.currentTime, 0.2);
    },

    /* ---------- good news ---------- */
    /** n: how many gates in a row */
    gate(n = 1) {
      const at = context.currentTime;
      const chord = currentMusic()?.chord() ?? [57, 60, 64, 69];
      chord.forEach((note, i) =>
        ping(at + i * 0.035, note + 12, 0.5, 0.06, { type: 'sawtooth', bright: 2600, targets: [...wet, out.echo] }),
      );
      ping(at + 0.14, chord.at(-1) + 24 + min(n - 1, 5) * 2, 0.5, 0.05, { targets: [...wet, out.echo] });
      hiss({
        at,
        shape: [
          [0.05, 0.2],
          [0.8, 0],
        ],
        pitch: 500,
        q: 1.2,
        to: wet,
        sweep: [[0.45, 4200 + min(n, 8) * 300]],
      });
    },
    /** A world wakes. index: which world, each has its own tune */
    awake(index = 0) {
      const at = context.currentTime;
      const music = currentMusic();
      const root = music ? music.degree(0) - 24 : 45;
      brass(at, [root, root + 7, root + 12, ...(music ? [2, 4, 7].map((k) => music.degree(k) - 12) : [])], 2.2, 0.075);
      thud({ at, from: 118, to: 28, seconds: 2.4, level: 0.85, target: wet });
      hiss({
        at,
        shape: [
          [0.02, 0.2],
          [0.8, 0.09],
          [3.2, 0],
        ],
        type: 'highpass',
        pitch: 4200,
        q: 0.4,
        to: wet,
      });
      music?.motif(index);
    },
    /** a species trusts you */
    friend() {
      const at = context.currentTime;
      const music = currentMusic();
      const note = (k) => (music ? music.degree(k) - 12 : 57 + k * 2);
      [0, 2, 4, 7].forEach((k, i) => ping(at + i * 0.13, note(k) + 12, 0.7, 0.1, { type: 'triangle', targets: [...wet, out.echo] }));
      brass(at + 0.5, [note(0), note(2), note(4), note(7)], 1.7, 0.07);
    },
    /** something you have never seen before */
    discover() {
      const at = context.currentTime;
      const music = currentMusic();
      const note = (k) => (music ? music.degree(k) : 69 + k * 2);
      [4, 8, 11, 9].forEach((k, i) => ping(at + i * 0.24, note(k), 1.5, 0.075, { targets: [...wet, out.echo] }));
      hiss({
        at,
        shape: [
          [0.8, 0.05],
          [2.6, 0],
        ],
        type: 'highpass',
        pitch: 6500,
        q: 0.6,
        to: wet,
      });
    },

    /* ---------- strange places ---------- */
    /** a comet passes, pan: from -1 to 1 where it comes from */
    comet(pan = -0.8) {
      const at = context.currentTime;
      const place = context.createStereoPanner?.() ?? gain(1);
      if (place.pan) {
        place.pan.setValueAtTime(pan, at);
        place.pan.linearRampToValueAtTime(-pan, at + 2.6);
      }
      place.connect(out.effects);
      place.connect(gain(0.5, out.reverb));
      hiss({
        at,
        shape: [
          [1.1, 0.3],
          [1.5, 0.22],
          [3, 0],
        ],
        pitch: 420,
        q: 0.8,
        to: place,
        sweep: [
          [1.2, 1500],
          [3, 230],
        ],
      });
      for (let i = 0; i < 9; i++)
        ping(at + 0.5 + i * 0.16, 92 + floor(random() * 12), 0.3, 0.022 * random.span(0.4, 1), { targets: [place] });
    },
    /** One flash of a pulsar. Radio telescopes hear them as a dry tick */
    pulsar(closeness = 1) {
      const tick = painted(
        'tick',
        0.12,
        24000,
        (strip) =>
          clicks(
            strip,
            [
              { pitch: 820, decay: 0.009, level: 1 },
              { pitch: 1900, decay: 0.004, level: 0.6 },
              { pitch: 190, decay: 0.02, level: 0.7 },
            ],
            [{ at: 0.001, level: 1 }],
          ),
        0.3,
      );
      play(tick, { to: gain(0.35 * clamp(closeness) ** 1.5, out.effects, gain(0.8, out.reverb)) });
    },
    /** a place that hums: blackhole, pulsar, wind, ice, star. closeness 0..1. Call it in every frame, it fades by itself when you stop */
    near(kind, closeness, pan = 0) {
      if (!builders[kind]) return;
      let place = places[kind];
      if (!place) {
        if (closeness < 0.02) return;
        const level = gain(0);
        const side = panner(0, gain(1, out.water, gain(0.3, out.reverb)));
        level.connect(side);
        builders[kind](level);
        place = places[kind] = { level, side, goal: 0, heard: 0 };
      }
      place.goal = clamp(closeness) ** 1.6 * PLACE_LEVEL[kind];
      place.heard = context.currentTime;
      place.side.pan?.setTargetAtTime(clamp(pan, -0.8, 0.8), context.currentTime, 0.2);
    },
    tick() {
      const now = context.currentTime;
      for (const place of Object.values(places)) place.level.gain.setTargetAtTime(now - place.heard > 0.4 ? 0 : place.goal, now, 0.25);
    },
  };
}
