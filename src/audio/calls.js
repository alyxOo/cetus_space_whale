// What each animal says, painted after recordings and studies of the real ones. Pure functions: same animal, same sound.
// Every species has a file of its own in calls/, the fish share one. Whoever wants to change a voice opens that file and no other.
//
// Baleen whales sound with the larynx, whose U-shaped folds press on a cushion of fat: a creaking source in a large hollow throat.
// Toothed whales click with fat lips below the blowhole. Fish have no voice, their sounds are those of a body moving water.
// Blue whales are played half an octave to one and a half octaves higher and dolphins whistle a little lower than in nature, so that people and small
// speakers can hear them. The clicks of dolphins and narwhals lie far above what we hear, so they are several octaves lower here.
import { bluewhale } from './calls/bluewhale.js';
import { dolphin } from './calls/dolphin.js';
import { hammerhead, manta, whaleshark } from './calls/fish.js';
import { humpback } from './calls/humpback.js';
import { individualOf } from './calls/individual.js';
import { narwhal } from './calls/narwhal.js';
import { orca } from './calls/orca.js';
import { spermwhale } from './calls/spermwhale.js';
import { finish } from './synth.js';

/**
 * @typedef {'call' | 'answer' | 'song' | 'click' | 'buzz' | 'whisper'} Kind what an animal wants to say. A song is painted part by part
 *
 * @typedef {object} Utterance one sound, painted but not yet as loud as it should be
 * @property {import('./synth.js').Strip} strip
 * @property {number} pause how many seconds this animal would wait before the next part of a song
 * @property {number} [loud] compared with its usual strength
 * @property {boolean} [byPeak] clicks are nearly all silence, so they are measured by their peak, not by their strength
 *
 * @typedef {(who: import('./calls/individual.js').Individual, turn: number, about: { to?: number, heard?: number, sea: number }) => Utterance} Painter
 *   turn: counts the parts of a song or a talk. to: seed of the animal that is being answered, heard: the turn of its call. sea: which song the humpbacks
 *   here sing
 *
 * @typedef {object} SpeciesVoice what a file in calls/ gives away
 * @property {number} level how strong the loud parts are painted, so that all animals sound equally near
 * @property {number} carry how well the voice carries. Low notes cross whole oceans, high ones fade after a few lengths
 * @property {{ parts: number, each: number }} [phrase] how many parts of its song make a phrase, and about how many seconds each of them takes
 * @property {Record<Kind, Painter>} kinds
 */

/** @type {Record<string, SpeciesVoice>} by the ids of data/species.js */
export const CALLS = { humpback, bluewhale, spermwhale, orca, dolphin, narwhal, whaleshark, hammerhead, manta };

/**
 * Paints one sound. calf: a young one. pod: the family of an orca or a sperm whale. For turn, to, heard and sea see Painter
 * @param {string} species
 * @param {string} kind see Kind
 * @param {{ seed?: number, turn?: number, calf?: boolean, to?: number, heard?: number, sea?: number, pod?: number }} [options]
 */
export function paintSound(species, kind, { seed = 1, turn = 0, calf = false, to, heard, sea = 0, pod } = {}) {
  const { level, kinds } = CALLS[species];
  const paint = kinds[kind] ?? kinds.call;
  const { strip, pause, loud = 1, byPeak = false } = paint(individualOf(species, seed, { calf, pod }), turn, { to, heard, sea });
  const { samples, rate } = strip;
  if (byPeak) {
    finish(strip, 9, 0.0015); // so strong that only the limit for the peak counts
    for (let i = 0; i < samples.length; i++) samples[i] *= 0.8 * loud;
  } else finish(strip, level * loud, 0.008);
  return { samples, rate, seconds: samples.length / rate, pause };
}
