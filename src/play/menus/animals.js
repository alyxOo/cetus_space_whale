// The animals you can be. Those that do not trust you yet show how much is missing.
import { round } from '../../core/math.js';
import { SPECIES, SPECIES_IDS } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { at, make, shape } from '../page/elements.js';
import { EXCHANGES_FOR_FRIENDSHIP, isFriend, logbook, state, trust } from '../state.js';

/** one dot for every answer that it takes */
export function trustDots(species) {
  const n = round(trust(species) * EXCHANGES_FOR_FRIENDSHIP);
  const dots = Array.from({ length: EXCHANGES_FOR_FRIENDSHIP }, (_, i) => make('i', { class: i < n ? 'on' : null }));
  return make('span', { class: 'trust', role: 'img', 'aria-label': texts.animals.trust(n, EXCHANGES_FOR_FRIENDSHIP) }, ...dots);
}

/** isPlaying(): the menu was opened from a pause, so the animal changes right where it is */
export function createAnimals({ choice, screens, swimAs, isPlaying }) {
  const words = texts.animals;
  function pick(species) {
    choice.species = species;
    swimAs(species);
    screens.back();
  }
  function card(species) {
    const friend = isFriend(species);
    const isMet = friend || species in logbook.animals;
    const isYou = species === (isPlaying() ? state.species : choice.species);
    const howTo = SPECIES[species].voice === 'none' ? words.silent : words.befriend;
    return make(
      friend ? 'button' : 'div',
      {
        class: `beast ${isMet ? 'met' : ''} ${friend ? 'friend' : ''} ${isYou ? 'you' : ''}`,
        onclick: friend ? () => pick(species) : null,
        'data-first': isYou,
        'aria-current': isYou || null,
      },
      shape(species, {}),
      make('b', {}, isMet ? SPECIES[species].name : words.unknown),
      friend ? make('span', { class: 'state' }, isYou ? words.you : words.choose) : trustDots(species),
      !friend && make('p', {}, howTo(logbook.animals[species] ?? 0, EXCHANGES_FOR_FRIENDSHIP)),
    );
  }
  return { draw: () => at('animalList').replaceChildren(...SPECIES_IDS.map(card)) };
}
