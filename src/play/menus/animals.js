// The animals you can be, as outlines side by side. Below them stands what is known about the one that you look at, and how to win its trust.
import { round } from '../../core/math.js';
import { SPECIES, SPECIES_IDS } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { feeling, MANNERS } from '../../life/social.js';
import { at, make, shape } from '../page/elements.js';
import { EXCHANGES_FOR_FRIENDSHIP, isFriend, logbook, state, trust } from '../state.js';

/** one dot for every answer that it takes */
export function trustDots(species) {
  const n = round(trust(species) * EXCHANGES_FOR_FRIENDSHIP);
  const dots = Array.from({ length: EXCHANGES_FOR_FRIENDSHIP }, (_, i) => make('i', { class: i < n ? 'on' : null }));
  return make('span', { class: 'trust', role: 'img', 'aria-label': texts.animals.trust(n, EXCHANGES_FOR_FRIENDSHIP) }, ...dots);
}

/** How to win the trust of an animal. you: the one that you are. Hunters keep silent, and whoever flees from you never answers either */
export function howToWin(species, you) {
  const { befriend, silent, deaf } = texts.animals;
  if (!MANNERS[feeling(species, you)].answers) return deaf(SPECIES[you].name);
  const tell = SPECIES[species].voice === 'none' ? silent : befriend;
  return tell(logbook.animals[species] ?? 0, EXCHANGES_FOR_FRIENDSHIP);
}

/** what this kind does for you while it swims with you, or that it never does with the animal that you are */
export function whatItDoes(species, you) {
  const { helps, shuns } = texts.animals;
  return MANNERS[feeling(species, you)].joins ? helps(species) : shuns(species, SPECIES[you].name);
}

/** isPlaying(): the menu was opened from a pause, so the animal changes right where it is */
export function createAnimals({ choice, screens, swimAs, isPlaying }) {
  const words = texts.animals;
  const you = () => (isPlaying() ? state.species : choice.species);
  const isYou = (species) => species === you();
  const isMet = (species) => isFriend(species) || species in logbook.animals;
  const nameOf = (species) => (isMet(species) ? SPECIES[species].name : words.unknown);

  /** the lines below the outlines */
  function look(species) {
    const friend = isFriend(species);
    const line = friend ? `${texts.species[species].facts[0]} ${texts.eats(Object.keys(SPECIES[species].eats))}` : howToWin(species, you());
    at('animalCard').replaceChildren(
      make('h3', {}, nameOf(species)),
      friend ? make('b', { class: isYou(species) ? 'you' : null }, isYou(species) ? words.you : words.choose) : trustDots(species),
      make('p', {}, line),
      make('p', { class: 'help' }, whatItDoes(species, you())),
    );
  }
  /** The first press makes you this animal, and you see it beside the panel. One more on the same leads back. The others tell how to win their trust */
  function pick(species) {
    if (!isFriend(species)) {
      look(species);
      return at('animalCard').scrollIntoView({ block: 'nearest' }); // on a low screen it stands below the end of the page
    }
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
