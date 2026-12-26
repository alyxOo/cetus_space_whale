// A sound of yours goes out: which groups hear it, and which of them answer. One call gets one answer, now and then a second one a little later.
import { FLIGHT } from '../../config.js';
import { arrival, hear, repliers } from '../groups.js';

const SECOND = { often: 0.25, late: [2.5, 6] }; // how often a second group joins in, and how many seconds later
const SONG = [9, 15]; // seconds between two answers to one long song

/** Returns spread({ from, species, kind, strength }): kind is call, song or click */
export function createAnswers({ scene, groups, chance }) {
  let songAt = 0; // from when on somebody answers your song again
  return function spread(sound) {
    const { from, species, kind, strength } = sound;
    const arrives = (group) => arrival(group, sound, scene.time, FLIGHT.soundSpeed);
    const listening = groups.filter((group) => arrives(group) < Infinity);
    const [first, second] = kind === 'song' && scene.time < songAt ? [] : repliers(listening, from, species);
    if (kind === 'song' && first) songAt = scene.time + chance.span(...SONG);
    const joinsIn = chance() < SECOND.often;
    for (const group of listening) {
      const answers = group === first || (group === second && joinsIn);
      const late = group === second ? chance.span(...SECOND.late) : 0;
      hear(group, { from, species, kind, strength, at: arrives(group), answers, late });
    }
  };
}
