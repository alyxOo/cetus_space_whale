// Lets animals be heard: paints their sounds, sends them through the water, and keeps a conversation going.
import { max } from '../core/math.js';
import { SPECIES } from '../data/species.js';
import { CALLS } from './calls.js';
import { createDistance } from './voices/distance.js';
import { createShelf } from './voices/shelf.js';
import { createSinging } from './voices/singing.js';

/** @param {import('./engine.js').Engine} engine */
export function createVoices(engine) {
  const { context } = engine;
  const { painted, setSea } = createShelf(engine);
  const send = createDistance(engine);
  const singing = createSinging(engine, painted);
  const phrases = []; // of songs that are still going on
  const ahead = []; // sounds to paint in quiet moments

  /** how often each animal has spoken, so that it does not repeat itself. What it says and what it sings is counted apart */
  const turns = { talk: new Map(), song: new Map() };
  const calls = new Map(); // the turn of the last call of each animal, for whoever repeats it
  const nextTurn = (counts, species, seed) => {
    const key = species + seed;
    const turn = counts.get(key) ?? 0;
    counts.set(key, turn + 1);
    return turn;
  };

  return {
    /** another voyage, another song. Whoever was in the middle of one is not here any more */
    setSea(number) {
      phrases.length = 0;
      setSea(number);
    },
    /** whoever is in the middle of a song breaks off */
    hush: () => void (phrases.length = 0),
    /**
     * One sound of one animal. Returns how many seconds it lasts.
     * kind: call, answer, song (a whole phrase, or `parts` of it), click, buzz, whisper
     * to: seed of the animal it speaks to (dolphins copy its whistle, orcas its call, sperm whales its coda), calf: a young one, pod: the family of an orca
     * or a sperm whale, wait: seconds until it starts, place: tells where it is by the time that the next part of a song begins
     * @param {string} species
     * @param {string} kind
     * @param {{ seed?: number, distance?: number, pan?: number, strength?: number, calf?: boolean, to?: number, pod?: number, parts?: number,
     *   wait?: number, place?: () => { distance: number, pan: number } }} [options]
     */
    voice(species, kind, { seed = 1, distance = 0, pan = 0, strength = 1, calf = false, to, pod, parts, wait = 0, place } = {}) {
      const options = { seed, calf, to, pod };
      const way = { species, distance, pan, strength };
      if (kind === 'song' && SPECIES[species].voice !== 'none') {
        const { phrase } = CALLS[species];
        const count = parts ?? phrase.parts;
        if (phrases.length > 5) phrases.shift();
        phrases.push({ species, options, way, place, left: count, at: context.currentTime + wait + 0.02 });
        return count * phrase.each;
      }
      const turn = nextTurn(turns.talk, species, seed);
      if (kind === 'call') calls.set(species + seed, turn);
      const sound = painted(species, kind, { ...options, turn, heard: to === undefined ? undefined : calls.get(species + to) });
      send(sound, { ...way, at: context.currentTime + wait });
      return sound.seconds;
    },

    /** paints the first sounds of an animal in advance, so that the player's first call comes at once */
    prepare(species, seed = 1) {
      if (SPECIES[species].voice === 'none') return;
      const part = singing.partOf(species, seed);
      for (const turn of [part, part + 1]) ahead.push(() => painted(species, 'song', { seed, turn, calf: false }));
      ahead.push(() => painted(species, 'call', { seed, turn: turns.talk.get(species + seed) ?? 0, calf: false }));
    },

    /** the player begins to sing. singMove bends the voice, so call it in every frame until singStop */
    singStart: singing.start,
    singMove: singing.move,
    singStop: singing.stop,

    /** paints at most one part of a song at a time, shortly before it is needed */
    tick() {
      const now = context.currentTime;
      const phrase = phrases.find((p) => p.at < now + 0.25);
      if (!phrase) return void ahead.shift()?.();
      const { species, options, way, place } = phrase;
      const sound = painted(species, 'song', { ...options, turn: nextTurn(turns.song, species, options.seed) });
      const at = max(phrase.at, now + 0.01);
      send(sound, { ...way, ...place?.(), at });
      phrase.at = at + sound.seconds + sound.pause;
      if (--phrase.left <= 0) phrases.splice(phrases.indexOf(phrase), 1);
    },
  };
}
