// The animals you can be, as outlines side by side. Below them stands what is known about the one that you look at, and how to win its trust.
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
  const isYou = (species) => species === (isPlaying() ? state.species : choice.species);
  const isMet = (species) => isFriend(species) || species in logbook.animals;
  const nameOf = (species) => (isMet(species) ? SPECIES[species].name : words.unknown);

  /** the lines below the outlines */
  function look(species) {
    const friend = isFriend(species);
    const { voice, eats } = SPECIES[species];
    const howTo = voice === 'none' ? words.silent : words.befriend;
    const line = friend
      ? `${texts.species[species].facts[0]} ${texts.eats(Object.keys(eats))}`
      : howTo(logbook.animals[species] ?? 0, EXCHANGES_FOR_FRIENDSHIP);
    at('animalCard').replaceChildren(
      make('h3', {}, nameOf(species)),
      friend ? make('b', { class: isYou(species) ? 'you' : null }, isYou(species) ? words.you : words.choose) : trustDots(species),
      make('p', {}, line),
    );
  }
  /** The first press makes you this animal, and you see it beside the panel. One more on the same leads back */
  function pick(species) {
    if (!isFriend(species)) return look(species);
    if (isYou(species)) return void screens.back();
    choice.species = species;
    swimAs(species);
    draw();
    at('animalList').querySelector('[aria-current]')?.focus({ preventScroll: true });
  }
  function tile(species) {
    const friend = isFriend(species);
    const button = make(
      'button',
      {
        class: `beast ${isMet(species) ? 'met' : ''} ${friend ? 'friend' : ''} ${isYou(species) ? 'you' : ''}`,
        'aria-label': nameOf(species),
        'aria-disabled': !friend,
        'aria-current': isYou(species) || null,
        'data-first': isYou(species),
        'data-id': species,
        onclick: () => pick(species),
      },
      shape(species, {}),
      make('b', {}, isMet(species) ? SPECIES[species].name : '?'),
      !friend && trustDots(species),
    );
    button.onfocus = button.onpointerenter = () => look(species);
    return button;
  }
  function draw() {
    at('animalList').replaceChildren(...SPECIES_IDS.map(tile));
    look(SPECIES_IDS.find(isYou) ?? SPECIES_IDS[0]);
  }
  return { draw };
}
