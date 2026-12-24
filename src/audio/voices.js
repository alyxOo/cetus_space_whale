// Lets animals be heard: paints a sound, sends it through as much water as lies between, and keeps a conversation going.
import { clamp, exp, floor, max, min } from '../core/math.js';
import { SPECIES } from '../data/species.js';
import { paintSound } from './calls.js';

/** How well a voice carries. Low notes cross whole oceans, high ones fade after a few lengths */
const CARRY = {
  humpback: 1.8,
  bluewhale: 3,
  spermwhale: 1.4,
  orca: 1.1,
  dolphin: 1.2,
  narwhal: 1,
  whaleshark: 0.6,
  hammerhead: 0.5,
  manta: 0.5,
};
const SONG_PARTS = { humpback: 5, bluewhale: 2, spermwhale: 3, orca: 3, dolphin: 3, narwhal: 3 };

export function createVoices(engine) {
  const { context, gain, filter, panner, play, bufferOf, admit, out } = engine;
  const turns = new Map(); // how often each animal has spoken, so that it does not repeat itself
  const shelf = new Map(); // sounds painted lately
  const songs = []; // phrases that are still going on
  const ahead = []; // sounds to paint in quiet moments
  let sea = 0; // which song the humpbacks sing here

  const painted = (species, kind, options) => {
    const key = [species, kind, options.seed, options.turn, options.calf ? 1 : 0, options.to ?? '', options.pod ?? '', sea].join();
    let sound = shelf.get(key);
    if (!sound) {
      const { samples, rate, seconds, pause } = paintSound(species, kind, { ...options, sea });
      sound = { buffer: bufferOf(samples, rate), seconds, pause };
      if (shelf.size > 48) shelf.delete(shelf.keys().next().value);
      shelf.set(key, sound);
    }
    return sound;
  };
  const nextTurn = (species, seed) => {
    const key = species + seed;
    const turn = turns.get(key) ?? 0;
    turns.set(key, turn + 1);
    return turn;
  };

  /** sends a sound through the water. Nothing happens if there are louder ones already */
  const send = (sound, { at = context.currentTime, species, distance = 0, pan = 0, strength = 1 }) => {
    const far = distance / CARRY[species];
    const loud = strength / (1 + far / 90) ** 0.8;
    const until = at + sound.seconds;
    let stop = null;
    if (loud < 0.012 || !admit({ loud, until, stop: () => stop() })) return;
    const place = panner(clamp(pan * (0.35 + far / 200), -0.9, 0.9), out.voices);
    const dry = gain(loud, filter('lowpass', 500 + 17000 * exp(-far / 520), 0.5, place));
    // what comes from far away has bounced around for long
    const wet = gain((0.3 * strength) / (1 + far / 420), filter('lowpass', 700 + 9000 * exp(-far / 700), 0.5, out.reverb));
    const source = play(sound.buffer, { at, to: dry });
    source.connect(wet);
    stop = () => {
      for (const level of [dry, wet]) level.gain.setTargetAtTime(0, context.currentTime, 0.02);
      source.stop(context.currentTime + 0.1);
    };
    engine.speaking(loud * 1.3);
  };

  let own = null; // the voice of the player while it sings
  const nextPart = () => {
    const sound = painted(own.species, 'song', { seed: own.seed, turn: own.turn++, calf: false });
    const at = context.currentTime + max(0.012, own.left / own.speed + (own.turn > 1 ? min(0.28, sound.pause * 0.4) : 0));
    const source = play(sound.buffer, { at, to: own.color, speed: own.speed });
    own.sources = own.sources.filter((s) => s.until > context.currentTime);
    own.sources.push({ source, until: at + sound.seconds * 1.6 });
    own.left = (at - context.currentTime) * own.speed + sound.seconds;
  };
  /** fish hum with their whole body: water that swells with every stroke of the tail */
  const hum = () => {
    const nodes = [];
    const swell = gain(0.55, own.color);
    const stroke = context.createOscillator();
    stroke.frequency.value = 0.9;
    stroke.connect(gain(0.45, swell.gain));
    const deep = context.createOscillator();
    deep.type = 'triangle';
    deep.frequency.value = 74;
    deep.connect(gain(0.34, swell));
    const fifth = context.createOscillator();
    fifth.type = 'triangle';
    fifth.frequency.value = 111.5;
    fifth.connect(gain(0.16, swell));
    const water = play(engine.noise, { to: filter('bandpass', 210, 1.6, gain(0.5, swell)), loop: true });
    [stroke, deep, fifth].forEach((node) => node.start());
    nodes.push(stroke, deep, fifth, water);
    return { nodes, stroke, tones: [deep, fifth] };
  };

  return {
    /** the song of this sea. Another voyage, another song */
    setSea(number) {
      sea = number;
    },
    /**
     * One sound of one animal. Returns how many seconds it lasts.
     * kind: call, answer, song (a whole phrase, or `parts` of it), click, buzz, whisper
     * to: seed of the animal it speaks to (dolphins copy its whistle, orcas its call), calf: a young one, pod: family of an orca, wait: seconds until it starts
     */
    voice(species, kind, { seed = 1, distance = 0, pan = 0, strength = 1, calf = false, to, pod, parts, wait = 0 } = {}) {
      const options = { seed, calf, to, pod };
      const way = { species, distance, pan, strength };
      if (kind === 'song' && SPECIES[species].voice !== 'none') {
        const count = parts ?? SONG_PARTS[species] ?? 1;
        if (songs.length > 5) songs.shift();
        songs.push({ species, options, way, left: count, at: context.currentTime + wait + 0.02 });
        return count * (species === 'bluewhale' ? 7.4 : 1.8);
      }
      const sound = painted(species, kind, { ...options, turn: nextTurn(species, seed) });
      send(sound, { ...way, at: context.currentTime + wait });
      return sound.seconds;
    },

    /** paints the first sounds of an animal in advance, so that the player's first call comes at once */
    prepare(species, seed = 1) {
      if (SPECIES[species].voice === 'none') return;
      const part = turns.get(species + seed + 'song') ?? 0;
      for (const turn of [part, part + 1]) ahead.push(() => painted(species, 'song', { seed, turn, calf: false }));
      ahead.push(() => painted(species, 'call', { seed, turn: turns.get(species + seed) ?? 0, calf: false }));
    },

    /** the player begins to sing. singMove bends the voice, so call it in every frame until singStop */
    singStart(species, seed = 1) {
      if (own) this.singStop();
      const gate = gain(0, out.effects);
      gate.connect(gain(0.55, out.reverb));
      gate.gain.setTargetAtTime(0.5, context.currentTime, 0.03);
      own = { species, seed, gate, color: filter('lowpass', 4000, 0.6, gate), sources: [], left: 0, speed: 1, last: context.currentTime };
      own.turn = turns.get(species + seed + 'song') ?? 0;
      if (SPECIES[species].voice === 'none') own.hum = hum();
      else nextPart();
    },
    /** pitch -1..1 (diving, climbing), strong 0..1 */
    singMove(pitch, strong = 0) {
      if (!own) return;
      const now = context.currentTime;
      own.speed = 2 ** ((clamp(pitch, -1, 1) * 5) / 12);
      own.color.frequency.setTargetAtTime(2600 + 9000 * strong + 2500 * max(0, pitch), now, 0.12);
      own.gate.gain.setTargetAtTime(0.42 + 0.2 * strong, now, 0.12);
      if (own.hum) {
        own.hum.stroke.frequency.setTargetAtTime(0.8 + 1.2 * strong, now, 0.3);
        own.hum.tones.forEach((tone, i) => tone.frequency.setTargetAtTime([74, 111.5][i] * own.speed, now, 0.15));
      } else {
        own.left -= (now - own.last) * own.speed;
        own.sources.forEach(({ source }) => source.playbackRate.setTargetAtTime(own.speed, now, 0.09));
        if (own.left / own.speed < 0.14) nextPart();
      }
      own.last = now;
      engine.speaking(0.75);
    },
    singStop() {
      if (!own) return;
      const now = context.currentTime;
      const { gate, sources, hum: body } = own;
      gate.gain.cancelScheduledValues(now);
      gate.gain.setTargetAtTime(0, now, 0.09);
      [...sources.map((s) => s.source), ...(body?.nodes ?? [])].forEach((node) => node.stop(now + 0.7));
      setTimeout(() => gate.disconnect(), 1500);
      turns.set(own.species + own.seed + 'song', own.turn);
      own = null;
    },
    get singing() {
      return !!own;
    },

    /** paints at most one part of a song at a time, shortly before it is needed */
    tick() {
      const now = context.currentTime;
      const song = songs.find((s) => s.at < now + 0.25);
      if (!song) return ahead.shift()?.();
      const sound = painted(song.species, 'song', { ...song.options, turn: nextTurn(song.species + 'song', song.options.seed) });
      const at = max(song.at, now + 0.01);
      send(sound, { ...song.way, at });
      song.at = at + sound.seconds + sound.pause;
      if (--song.left <= 0) songs.splice(songs.indexOf(song), 1);
    },
    get waiting() {
      return songs.length;
    },
    /** which part of its song an animal has reached */
    partOf: (species, seed) => floor(turns.get(species + 'song' + seed) ?? 0),
  };
}
