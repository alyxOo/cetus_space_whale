// The animals you can meet, talk to and later swim as. Shape, skin, voice and social life live in their own modules
// (life/anatomy, life/skins, audio/voices, life/social), all of them keyed by the same ids.

/**
 * @typedef {object} Species
 * @property {string} name
 * @property {'mammal' | 'fish'} kind
 * @property {number} seed which of its kind you are. It decides over your skin, your voice, and whether you look like a bull or a cow. Your calf swims beside
 *   its mother, so the orca with this number is a cow. The narwhal has a tusk, as a few of the females do
 * @property {number} length nose to tail in units. One unit is 1.1 metres, and all of them are as large as in the sea. Of the whales up to the notch between
 *   the flukes, of the narwhal without its tusk. For a manta it is a little more than from the tips of its head fins to the root of its tail, and its wings
 *   are 3.6 units wide.
 *   Where males grow larger this is a female, because you are one
 * @property {{ share?: number, longer?: number }} [males] share: how many of the grown ones in a group are males, 0 to 1, where they look different.
 *   longer: how many times as long as a female they are, where that is easy to see
 * @property {number} [young] how long a newborn is, as a share of its mother. Fish leave theirs alone
 * @property {number} [grown] and how long it is when it is weaned or leaves her. Where these come from stands in research/animals.md
 * @property {number} view how large it is as a whole, 1 is the humpback. Whoever you are fills the picture: the camera, the light behind your fins, the rings
 *   of your voice, your mouth and the swarms you eat all follow this number, so a small animal sees a larger world and never becomes a tiny one
 * @property {{ speed: number, turn: number, stroke: number }} swim compared with the humpback
 * @property {'lunge' | 'filter' | 'snap' | 'suction'} feeding lunge: gulps a swarm, then strains the water through the baleen. filter: swims through with
 *   the mouth open. snap: catches single animals. suction: sucks them in
 * @property {Record<string, number>} eats what it eats in the sea, and how often it meets each of them here. How they live stands in world/swarms/habits.js,
 *   and where this is from in research/animals.md
 * @property {string[]} [also] what it eats besides when somebody whom it swims with has found it, see play/company/eating.js. From the same place
 * @property {'larynx' | 'nose' | 'none'} voice larynx: baleen whales sing with the larynx, mouth and blowholes closed, so here they sing and gulp in turns.
 *   nose: toothed whales make sound below the blowhole, so they can click while they feed. none: fish have no voice
 * @property {0 | 1 | 2} blowholes baleen whales have two, toothed whales one, fish none
 */

/** @type {Record<string, Species>} */
export const SPECIES = {
  humpback: {
    name: 'Humpback whale',
    kind: 'mammal',
    seed: 137,
    length: 12.6,
    young: 0.33,
    grown: 0.7,
    view: 1,
    swim: { speed: 1, turn: 1, stroke: 1 },
    feeding: 'lunge',
    eats: { krill: 3, herring: 2 },
    also: ['sardines'],
    voice: 'larynx',
    blowholes: 2,
  },
  bluewhale: {
    name: 'Blue whale',
    kind: 'mammal',
    seed: 154,
    length: 22.5,
    young: 0.29,
    grown: 0.64,
    view: 1.4,
    swim: { speed: 1.1, turn: 0.62, stroke: 0.6 },
    feeding: 'lunge',
    eats: { krill: 1 },
    voice: 'larynx',
    blowholes: 2,
  },
  spermwhale: {
    name: 'Sperm whale',
    kind: 'mammal',
    seed: 171,
    length: 10,
    males: { longer: 1.45 }, // the families have none, see life/social.js
    young: 0.35,
    grown: 0.61,
    view: 0.73,
    swim: { speed: 0.95, turn: 0.78, stroke: 0.75 },
    feeding: 'suction',
    eats: { squid: 1 },
    voice: 'nose',
    blowholes: 1,
  },
  orca: {
    name: 'Orca',
    kind: 'mammal',
    seed: 70,
    length: 5.7,
    males: { share: 0.45, longer: 1.14 },
    young: 0.37,
    grown: 0.7,
    view: 0.42,
    swim: { speed: 1.2, turn: 1.3, stroke: 1.35 },
    feeding: 'snap',
    eats: { salmon: 3, herring: 2 },
    voice: 'nose',
    blowholes: 1,
  },
  dolphin: {
    name: 'Bottlenose dolphin',
    kind: 'mammal',
    seed: 120,
    length: 2.8,
    young: 0.4,
    grown: 0.8,
    view: 0.19,
    swim: { speed: 1.25, turn: 1.7, stroke: 2 },
    feeding: 'snap',
    eats: { sardines: 3, squid: 1 },
    also: ['herring'],
    voice: 'nose',
    blowholes: 1,
  },
  narwhal: {
    name: 'Narwhal',
    kind: 'mammal',
    seed: 120,
    length: 4.2,
    males: { share: 0.62 },
    young: 0.36,
    grown: 0.62,
    view: 0.29,
    swim: { speed: 0.95, turn: 1.25, stroke: 1.4 },
    feeding: 'suction',
    eats: { cod: 3, halibut: 2, squid: 1 },
    voice: 'nose',
    blowholes: 1,
  },
  whaleshark: {
    name: 'Whale shark',
    kind: 'fish',
    seed: 171,
    length: 9.5,
    view: 0.64,
    swim: { speed: 0.85, turn: 0.75, stroke: 0.7 },
    feeding: 'filter',
    eats: { plankton: 3, krill: 1 },
    also: ['sardines', 'squid'],
    voice: 'none',
    blowholes: 0,
  },
  hammerhead: {
    name: 'Scalloped hammerhead',
    kind: 'fish',
    seed: 171,
    length: 2.9,
    view: 0.17,
    swim: { speed: 1.1, turn: 1.6, stroke: 1.7 },
    feeding: 'snap',
    eats: { sardines: 3, squid: 1 },
    also: ['herring'],
    voice: 'none',
    blowholes: 0,
  },
  manta: {
    name: 'Reef manta ray',
    kind: 'fish',
    seed: 86,
    length: 2.016,
    view: 0.29,
    swim: { speed: 0.95, turn: 1.3, stroke: 0.8 },
    feeding: 'filter',
    eats: { plankton: 1 },
    also: ['krill'],
    voice: 'none',
    blowholes: 0,
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);

/** the number of the family to which the animal with this seed belongs. Orcas and sperm whales speak the dialect of their family */
export const familyOf = (seed) => Math.floor(seed / 16);
