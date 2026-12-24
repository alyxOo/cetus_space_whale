// Plays the pieces: a synthwave band whose players join in as more worlds wake, and who play softer or wilder with the mood.
// Everything is planned a moment ahead on the clock of the sound card, so it stays in time whatever the picture does.
import { clamp, floor, max, min, sin, TAU } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { hertz } from './engine.js';
import { MOTIFS, PIECES } from './pieces.js';

// Which player joins at how many awake worlds. Pads, bells and the deep tone are there from the start
const JOINS = { bass: 1, kick: 2, hat: 2, arp: 3, snare: 4, lead: 5, harmony: 6 };
/** how loud each player is in each mood */
const MOODS = {
  drift: {
    pad: 1,
    deep: 0.9,
    bell: 1,
    pulse: 0.25,
    bass: 0,
    kick: 0,
    hat: 0,
    arp: 0.35,
    snare: 0,
    lead: 0,
    harmony: 0,
    choir: 0.35,
    open: 0.25,
  },
  travel: {
    pad: 0.8,
    deep: 0.5,
    bell: 0.45,
    pulse: 1,
    bass: 1,
    kick: 1,
    hat: 1,
    arp: 1,
    snare: 1,
    lead: 1,
    harmony: 1,
    choir: 0,
    open: 0.6,
  },
  near: {
    pad: 1,
    deep: 0.8,
    bell: 1,
    pulse: 0.5,
    bass: 0.7,
    kick: 0.75,
    hat: 0.4,
    arp: 0.6,
    snare: 0.55,
    lead: 0.4,
    harmony: 0,
    choir: 0.7,
    open: 0.4,
  },
  finale: { pad: 1, deep: 0.6, bell: 0.7, pulse: 1, bass: 1, kick: 1, hat: 1, arp: 1, snare: 1, lead: 1, harmony: 1, choir: 1, open: 1 },
};
const LOUDNESS = {
  pad: 0.05,
  deep: 0.075,
  bell: 0.1,
  pulse: 0.075,
  bass: 0.1,
  kick: 0.62,
  hat: 0.24,
  arp: 0.062,
  snare: 0.46,
  lead: 0.098,
  harmony: 0.056,
  choir: 0.055,
};
const STEADY = new Set(['deep', 'bell', 'kick', 'hat', 'snare']); // players that do not dip with the kick

export function createMusic(engine, pieceId, { seed = 1 } = {}) {
  const { context, gain, filter, panner, delay, hiss, thud, out } = engine;
  const piece = PIECES[pieceId] ?? PIECES.cetus;
  const random = createRandom(seed * 7919 + 3);
  const sixteenth = 60 / piece.bpm / 4;
  const home = pieceId === 'endless' ? (seed * 5) % 7 : 0; // every endless sky sounds a little higher or lower

  /* the band: one fader per player. Soft players dip a little with every kick, which makes the music breathe */
  const stage = gain(0, out.music);
  stage.gain.setTargetAtTime(1, context.currentTime, 0.5);
  const pump = gain(1, stage);
  const swings = [];
  const wide = gain(1); // a chorus as in the string machines of that time
  for (const [seconds, side, speed] of [
    [0.013, -0.8, 0.31],
    [0.019, 0.8, 0.43],
  ]) {
    const copy = delay(seconds, panner(side, gain(0.75, pump)));
    const swing = context.createOscillator();
    swing.frequency.value = speed;
    swing.connect(gain(0.0028, copy.delayTime));
    swing.start();
    swings.push(swing);
    wide.connect(copy);
  }
  wide.connect(gain(0.5, pump));
  const held = filter('highpass', 170, 0.5, wide); // leaves the low notes to the bass
  const faders = {};
  const goals = {};
  for (const name of Object.keys(LOUDNESS)) {
    faders[name] = gain(0, name === 'pad' || name === 'choir' ? held : STEADY.has(name) ? stage : pump);
    goals[name] = 0;
  }
  const sends = { pad: 0.35, bell: 0.8, arp: 0.18, lead: 0.4, harmony: 0.4, choir: 0.7, snare: 0.12, deep: 0.1 };
  for (const [name, amount] of Object.entries(sends)) faders[name].connect(gain(amount, out.reverb));
  for (const [name, amount] of Object.entries({ bell: 0.45, arp: 0.5, lead: 0.32, harmony: 0.2 }))
    faders[name].connect(gain(amount, out.echo));

  /* ---------- the instruments ---------- */
  const wave = (type, note, at, until, target, cents = 0) => {
    const swing = context.createOscillator();
    swing.type = type;
    swing.frequency.value = hertz(note);
    swing.detune.value = cents;
    swing.connect(target);
    swing.start(at);
    swing.stop(until);
    return swing;
  };
  /** loudness of one note: up, down to a level it holds, and out */
  const envelope = (target, { at, seconds, level, attack = 0.005, hold = 0.6, decay = 0.12, release = 0.08 }) => {
    const node = context.createGain();
    node.gain.setValueAtTime(0, at);
    node.gain.linearRampToValueAtTime(level, at + attack);
    node.gain.setTargetAtTime(level * hold, at + attack, decay);
    node.gain.setTargetAtTime(0, at + seconds, release);
    node.connect(target);
    return { node, until: at + seconds + release * 6 };
  };
  const wah = (type, target, { at, from, to, seconds, q = 1 }) => {
    const node = filter(type, from, q, target);
    node.frequency.setValueAtTime(from, at);
    node.frequency.setTargetAtTime(to, at + 0.004, seconds);
    return node;
  };

  const instruments = {
    pad(at, seconds, notes, open) {
      const { node, until } = envelope(faders.pad, {
        at,
        seconds,
        level: 1,
        attack: seconds * 0.16,
        hold: 0.85,
        decay: 1.2,
        release: 0.45,
      });
      const color = filter('lowpass', 500 + open * 500, 0.6, node);
      color.frequency.setValueAtTime(420 + open * 420, at);
      color.frequency.linearRampToValueAtTime(760 + open * 1500, at + seconds * 0.55);
      color.frequency.linearRampToValueAtTime(480 + open * 700, at + seconds);
      for (const note of notes) for (const cents of engine.light ? [0] : [-8, 7]) wave('sawtooth', note, at, until, color, cents);
    },
    /** a choir of nobody: the same saws through the shape of an open mouth */
    choir(at, seconds, notes) {
      const { node, until } = envelope(faders.choir, { at, seconds, level: 1, attack: seconds * 0.3, hold: 0.9, decay: 1, release: 0.5 });
      const mouth = [
        [620, 5, 1],
        [1050, 7, 0.6],
        [2500, 9, 0.25],
      ].map(([pitch, q, level]) => filter('bandpass', pitch, q, gain(level * 2.4, node)));
      const throat = gain(1, ...mouth);
      for (const note of notes.slice(-3)) wave('sawtooth', note + 12, at, until, throat, random.span(-9, 9));
    },
    deep(at, seconds, note) {
      const { node, until } = envelope(faders.deep, { at, seconds, level: 1, attack: 0.25, hold: 0.9, release: 0.3 });
      wave('triangle', note + 12, at, until, filter('lowpass', 380, 0.5, node));
      wave('sine', note, at, until, gain(0.7, node));
    },
    /** a bell of two sines, one bending the other, as in the electric pianos of 1984 */
    bell(at, seconds, note, level = 1) {
      const { node, until } = envelope(faders.bell, {
        at,
        seconds: seconds * 0.6,
        level,
        attack: 0.004,
        hold: 0.25,
        decay: 0.55,
        release: 0.7,
      });
      const tone = wave('sine', note, at, until, node);
      const pitch = hertz(note);
      for (const [ratio, bend, fade] of [
        [2, 1.1, 0.7],
        [7.02, 0.5, 0.12],
      ]) {
        const amount = context.createGain();
        amount.gain.setValueAtTime(pitch * bend, at);
        amount.gain.setTargetAtTime(pitch * bend * 0.12, at, fade);
        const helper = wave('sine', note, at, until, amount);
        helper.frequency.value = pitch * ratio;
        amount.connect(tone.frequency);
      }
    },
    pulse(at, note, open) {
      const { node, until } = envelope(faders.pulse, { at, seconds: sixteenth * 1.1, level: 1, hold: 0.2, decay: 0.08, release: 0.05 });
      wave('sawtooth', note, at, until, wah('lowpass', node, { at, from: 520 + open * 500, to: 170, seconds: 0.07, q: 2.5 }));
    },
    bass(at, seconds, note, open) {
      const { node, until } = envelope(faders.bass, { at, seconds, level: 1, attack: 0.004, hold: 0.42, decay: 0.1, release: 0.035 });
      const color = wah('lowpass', node, { at, from: 1250 + open * 900, to: 230 + open * 160, seconds: 0.09, q: 4 });
      wave('sawtooth', note, at, until, color, -4);
      wave('square', note, at, until, gain(0.6, color), 5);
      wave('sine', note, at, until, gain(0.55, node));
    },
    arp(at, note, open, loud) {
      const { node, until } = envelope(faders.arp, { at, seconds: sixteenth * 0.75, level: loud, hold: 0.2, decay: 0.07, release: 0.06 });
      wave(
        'square',
        note,
        at,
        until,
        wah('lowpass', node, { at, from: 1500 + open * 3000, to: 700 + open * 700, seconds: 0.06, q: 2.2 }),
        random.span(-4, 4),
      );
    },
    lead(at, seconds, note, from, fader = 'lead') {
      const { node, until } = envelope(faders[fader], { at, seconds, level: 1, attack: 0.02, hold: 0.78, decay: 0.3, release: 0.1 });
      const color = wah('lowpass', node, { at, from: 3300, to: 2100, seconds: 0.25, q: 1.3 });
      const tremble = context.createOscillator();
      const depth = context.createGain();
      tremble.frequency.value = 5.3;
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(seconds > 0.5 ? 13 : 0, at + min(0.9, seconds));
      tremble.connect(depth);
      tremble.start(at);
      tremble.stop(until);
      for (const cents of [-8, 8]) {
        const swing = wave('sawtooth', note, at, until, color, cents);
        swing.frequency.setValueAtTime(hertz(from), at);
        swing.frequency.setTargetAtTime(hertz(note), at, 0.03);
        depth.connect(swing.detune);
      }
    },
    kick(at, loud = 1) {
      thud({ at, from: 155, to: 44, seconds: 0.4, level: loud, target: faders.kick });
      hiss({
        at,
        shape: [
          [0.001, 0.14 * loud],
          [0.018, 0],
        ],
        type: 'highpass',
        pitch: 2600,
        to: faders.kick,
      });
      kicks.push(at);
      if (kicks.length > 40) kicks.shift(); // nobody is watching
      pump.gain.cancelScheduledValues(at);
      pump.gain.setValueAtTime(0.5, at);
      pump.gain.linearRampToValueAtTime(1, at + min(0.3, sixteenth * 3));
    },
    hat(at, loud, long = false) {
      hiss({
        at,
        shape: [
          [0.001, loud],
          [long ? 0.16 : 0.045, 0],
        ],
        type: 'highpass',
        pitch: 8200,
        to: faders.hat,
      });
    },
    /** the snare drum in a hall whose door slams shut, the sound of the decade */
    snare(at, loud = 1) {
      thud({ at, from: 225, to: 150, seconds: 0.14, level: 0.7 * loud, target: faders.snare });
      hiss({
        at,
        shape: [
          [0.001, loud],
          [0.15, 0],
        ],
        pitch: 1900,
        q: 0.6,
        to: faders.snare,
      });
      hiss({
        at,
        shape: [
          [0.001, 0.62 * loud],
          [0.2, 0.36 * loud],
          [0.222, 0],
        ],
        pitch: 1300,
        q: 0.4,
        to: faders.snare,
      });
    },
    tom(at, from) {
      thud({ at, from, to: from * 0.55, seconds: 0.26, level: 0.9, target: faders.snare });
    },
    crash(at, loud = 1) {
      hiss({
        at,
        shape: [
          [0.002, 0.34 * loud],
          [0.4, 0.13 * loud],
          [2.4, 0],
        ],
        type: 'highpass',
        pitch: 5200,
        q: 0.4,
        to: [faders.hat, out.reverb],
      });
    },
    /** noise that rises into the next part */
    riser(at, seconds) {
      hiss({
        at,
        shape: [
          [seconds * 0.95, 0.5],
          [seconds, 0],
        ],
        pitch: 400,
        q: 1.4,
        to: faders.hat,
        sweep: [[seconds, 6500]],
      });
    },
  };

  /* ---------- the arrangement ---------- */
  const kicks = [];
  let mood = 'drift';
  let awake = 0;
  let push = 0; // how fast the player swims, opens the filters
  let next = context.currentTime + 0.12;
  let step = 0; // counts sixteenths of the current part, 128 to a part
  let block = -1;
  let formAt = -1;
  let part = null;
  let taste = null; // the choices for the current part
  let shift = home;
  let motifs = []; // tunes of worlds waiting for the next bar

  const mix = (now = context.currentTime, slow = 0.7) => {
    const levels = MOODS[mood];
    for (const name of Object.keys(LOUDNESS)) {
      const joined = awake >= (JOINS[name] ?? 0) || mood === 'finale';
      let level = joined ? levels[name] : 0;
      if (name === 'pulse' && awake >= JOINS.bass) level = 0; // the bass takes over
      if (level === goals[name]) continue;
      goals[name] = level;
      faders[name].gain.setTargetAtTime(level * LOUDNESS[name], now, slow);
    }
  };
  const nextPart = () => {
    block++;
    const r = createRandom(seed * 131 + block * 17 + 5);
    if (mood === 'finale') part = piece.parts[block % 2 ? 'b' : 'a'];
    else if (mood === 'travel') {
      formAt++;
      part = piece.parts[piece.form[formAt % piece.form.length]];
      shift = home + piece.shifts[floor(formAt / piece.form.length) % piece.shifts.length];
    } else part = piece.parts[mood === 'near' && block % 3 === 1 ? 'c' : block % 5 === 4 ? 'c' : 'calm'];
    taste = {
      bass: r.pick(piece.bass),
      kick: r.pick(piece.kick),
      snare: r.pick(piece.snare),
      hat: r.pick(piece.hat),
      arp: [r.pick(piece.arp), r.pick(piece.arp)],
      sings: r() < 0.72, // whether the melody is heard this time
      chimes: r() < 0.6,
      wave: r.span(0, TAU),
      crash: r() < 0.7,
    };
  };

  const plan = (at) => {
    if (step % 128 === 0) nextPart();
    const bar = (step >> 4) % 8;
    const beat = step % 16;
    const { bass, notes } = part.chords[bar];
    const open = clamp(MOODS[mood].open + 0.35 * push + 0.12 * sin((step / 128) * TAU + taste.wave));
    const long = sixteenth * 16;
    const plays = (name) => goals[name] > 0;
    const last = bar === 7;
    const half = mood === 'near'; // half the drums, twice the space

    if (beat === 0) {
      mix(at);
      instruments.pad(
        at,
        long * 0.98,
        notes.map((n) => n + shift),
        open,
      );
      instruments.deep(at, long * 0.95, bass + shift);
      if (plays('choir') && bar % 2 === 0)
        instruments.choir(
          at,
          long * 1.95,
          notes.map((n) => n + shift),
        );
      if (motifs.length) tune(motifs.shift(), at);
    }
    if (plays('pulse') && beat % 2 === 0) instruments.pulse(at, bass + shift + 12, open);
    const stroke = taste.bass[beat];
    if (plays('bass') && stroke !== '.' && !(last && beat >= 14))
      instruments.bass(at, sixteenth * 1.3, bass + shift + 12 + { r: 0, o: 12, f: 7 }[stroke], open);

    if (plays('kick') && (half ? beat === 0 || (beat === 10 && bar % 2) : taste.kick[beat] === 'x'))
      instruments.kick(at, beat % 4 ? 0.85 : 1);
    if (plays('hat')) {
      const mark = taste.hat[beat];
      if (mark !== '.') instruments.hat(at, mark === 'x' ? 1 : 0.4, mark === 'x' && bar % 4 === 3 && beat === 14);
      if (step % 128 === 0 && taste.crash && goals.snare > 0) instruments.crash(at);
      if (last && beat === 0 && mood === 'travel') instruments.riser(at, long);
    }
    if (plays('snare')) {
      const mark = half ? (beat === 8 ? 'x' : '.') : taste.snare[beat];
      const fill = last && beat >= 10 && taste.crash && !half;
      if (fill) instruments.tom(at, [235, 235, 190, 190, 145, 145][beat - 10]);
      else if (mark !== '.') instruments.snare(at, mark === 'x' ? 1 : 0.4);
    }
    if (plays('arp') && (mood !== 'drift' || beat % 2 === 0)) {
      const { index, lift } = taste.arp[bar >> 2][mood === 'drift' ? (step >> 1) % 8 : step % 8];
      instruments.arp(at, notes[index] + lift + shift + 12, open, beat % 4 === 0 ? 1 : 0.75);
    }
    for (const { step: start, note, length } of part.melody[bar]) {
      if (start !== beat) continue;
      const seconds = sixteenth * length * 0.94;
      if (plays('lead') && (taste.sings || mood === 'finale')) {
        instruments.lead(at, seconds, note + shift, note + shift - (start ? 1 : 2));
        if (plays('harmony')) instruments.lead(at, seconds, thirdBelow(note, notes) + shift, thirdBelow(note, notes) + shift, 'harmony');
      } else if (plays('bell') && (mood !== 'travel' || awake < JOINS.lead) && (taste.chimes || part === piece.parts.calm))
        instruments.bell(at, seconds * 1.3, note + shift, 0.8);
    }
    step = (step + 1) % 128;
  };
  /** the nearest note of the chord at least a third below */
  const thirdBelow = (note, notes) => {
    for (let k = 3; k < 9; k++) if (notes.some((n) => (n - note + k + 120) % 12 === 0)) return note - k;
    return note - 12;
  };
  /** a step of the scale as a note, any octave */
  const degree = (k) => piece.tonic + shift + piece.scale[((k % 7) + 7) % 7] + 12 * floor(k / 7);
  const tune = (index, at, level = 1.1) => {
    for (const { degree: k, length, step: start } of MOTIFS[index % MOTIFS.length])
      instruments.bell(at + start * sixteenth, sixteenth * length * 2, degree(k), level);
  };

  mix();
  return {
    id: piece.id,
    kicks,
    sixteenth,
    /** plans everything up to that time */
    schedule(until) {
      if (next < context.currentTime - 0.3) next = context.currentTime + 0.05; // after a pause
      while (next < until) {
        plan(next);
        next += sixteenth;
      }
    },
    /** how many worlds are awake. now: without a fade */
    layers(count, now) {
      awake = count;
      mix(context.currentTime, now ? 0.02 : 0.9);
    },
    mood(name) {
      if (name === mood || !MOODS[name]) return;
      const wasFinale = mood === 'finale';
      mood = name;
      if (name === 'finale' || wasFinale) step = 0; // start its own part at once
      mix();
    },
    drive(amount) {
      push = clamp(amount);
    },
    /** the tune of a world, on the next bar, or right now */
    motif(index, now) {
      if (now) tune(index, context.currentTime + 0.03);
      else if (motifs.length < 2) motifs.push(index);
    },
    degree,
    /** a note that always fits: step k of the five-note scale */
    sweet: (k) => piece.tonic + shift + piece.sweet[((k % 5) + 5) % 5] + 12 * floor(k / 5),
    /** the chord that is sounding */
    chord: () => (part ? part.chords[max(0, (step - 1) >> 4) % 8].notes.map((n) => n + shift) : [57, 60, 64, 69]),
    stop(seconds = 1.5) {
      stage.gain.cancelScheduledValues(context.currentTime);
      stage.gain.setTargetAtTime(0, context.currentTime, seconds / 3);
      swings.forEach((swing) => swing.stop(context.currentTime + seconds * 2));
      setTimeout(() => stage.disconnect(), seconds * 2000);
    },
  };
}
