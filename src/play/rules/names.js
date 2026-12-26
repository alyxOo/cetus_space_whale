// What the news and the signs call an animal: one of its kind, and many of them.
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';

export const nameOf = (species) => SPECIES[species].name;
/** with a capital letter, as the first word of a sentence */
export function pluralOf(species) {
  const { plural } = texts.species[species];
  return plural[0].toUpperCase() + plural.slice(1);
}
/** those who swim together. Whale sharks and grown male whales come alone */
export const groupName = ({ species, members }) => (members.length > 1 ? pluralOf(species) : `The ${nameOf(species).toLowerCase()}`);
