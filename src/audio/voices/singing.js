// The player sings. Its song goes on part by part for as long as it wants, and bends when it dives or climbs. Fish hum with their whole body.
import { clamp, max, min } from '../../core/math.js';
import { SPECIES } from '../../data/species.js';

const BEND = 5; // half tones up and down
const HUM = { deep: 74, fifth: 111.5 }; // Hz

/**
 * @param {import('../engine.js').Engine} engine
 * @param {ReturnType<typeof import('./shelf.js').createShelf>['painted']} painted
 */
export function createSinging(engine, painted) {
  const { context, gain, filter, swing, play, noise, out } = engine;
  /** how far each animal has come in its song, so that it goes on where it stopped */
  const parts = new Map();
  const partOf = (species, seed) => parts.get(species + seed) ?? 0;

  // Two ways to sing. Both bend with move(speed, strong, now), where speed is 1 for the usual pitch, and end with stop(at)

  /** water that swells with every stroke of the tail */
  function hum(to) {
    const swell = gain(0.55, to);
    const stroke = swing(0.9, gain(0.45, swell.gain));
    const deep = swing(HUM.deep, gain(0.34, swell), { type: 'triangle' });
    const fifth = swing(HUM.fifth, gain(0.16, swell), { type: 'triangle' });
    const water = play(noise, { to: filter('bandpass', 210, 1.6, gain(0.5, swell)), loop: true });
    return {
      move(speed, strong, now) {
        stroke.frequency.setTargetAtTime(0.8 + 1.2 * strong, now, 0.3);
        deep.frequency.setTargetAtTime(HUM.deep * speed, now, 0.15);
        fifth.frequency.setTargetAtTime(HUM.fifth * speed, now, 0.15);
      },
      stop: (at) => [stroke, deep, fifth, water].forEach((node) => node.stop(at)),
    };
  }

  /** one part of the song after the other, each of them painted a moment before it is needed */
  function song(species, seed, to) {
    let turn = partOf(species, seed);
    let sources = [];
    let speed = 1;
    let left = 0; // seconds until the last part is over, at the speed it was painted for
    let last = context.currentTime;
    const next = () => {
      const now = context.currentTime;
      const sound = painted(species, 'song', { seed, turn, calf: false });
      const pause = sources.length ? min(0.28, sound.pause * 0.4) : 0; // it begins at once, also in the middle of its song
      const at = now + max(0.012, left / speed + pause);
      turn++;
      const source = play(sound.buffer, { at, to, speed });
      sources = sources.filter((s) => s.until > now);
      sources.push({ source, until: at + sound.seconds * 1.6 });
      left = (at - now) * speed + sound.seconds;
    };
    next();
    return {
      move(faster, strong, now) {
        speed = faster;
        left -= (now - last) * speed;
        last = now;
        sources.forEach(({ source }) => source.playbackRate.setTargetAtTime(speed, now, 0.09));
        if (left / speed < 0.14) next();
      },
      stop(at) {
        sources.forEach(({ source }) => source.stop(at));
        parts.set(species + seed, turn);
      },
    };
  }

  let own = null; // while it sings
  function stop() {
    if (!own) return;
    const now = context.currentTime;
    const { gate, voice } = own;
    gate.gain.cancelScheduledValues(now);
    gate.gain.setTargetAtTime(0, now, 0.09);
    voice.stop(now + 0.7);
    setTimeout(() => gate.disconnect(), 1500);
    own = null;
  }
  return {
    partOf,
    start(species, seed = 1) {
      stop();
      const gate = gain(0, out.voices.clear, gain(0.55, out.voices.reverb));
      gate.gain.setTargetAtTime(0.5, context.currentTime, 0.03);
      const color = filter('lowpass', 4000, 0.6, gate);
      own = { gate, color, voice: SPECIES[species].voice === 'none' ? hum(color) : song(species, seed, color) };
    },
    /** Call it in every frame. pitch -1..1 (diving, climbing), strong 0..1 */
    move(pitch, strong = 0) {
      if (!own) return;
      const now = context.currentTime;
      own.color.frequency.setTargetAtTime(2600 + 9000 * strong + 2500 * max(0, pitch), now, 0.12);
      own.gate.gain.setTargetAtTime(0.42 + 0.2 * strong, now, 0.12);
      own.voice.move(2 ** ((clamp(pitch, -1, 1) * BEND) / 12), strong, now);
      engine.speaking(0.75);
    },
    stop,
  };
}
