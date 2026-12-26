// What the logbook and the menus say about the animals, and what those who swim with you do for you.
import { FOOD, withArticle } from './swimming.js';

/**
 * What each kind does for you while it swims with you, see data/helps.js. words: beside its name on the display, so two or three of them. one, many: a sentence
 * without its beginning, for one animal and for more. now: the news at the moment from which on you have something of it, and what you can do. It gets who it is and
 * whether it is alone. What else an act says about it stands in play/company/, `news`
 */
const HELPS = {
  dolphin: {
    words: 'herding food',
    one: 'drives your food together, and every bite brings more',
    many: 'drive your food together, and every bite brings more',
    now: (is, { food }) => `${is('The dolphin has', 'The dolphins have')} driven the ${food} together. Swim right through`,
  },
  orca: {
    words: 'stunning food',
    one: 'strikes your food with its tail, and it cannot flee any more',
    many: 'strike your food with their tails, and it cannot flee any more',
    now: (is, { food }) => `${is('The orca has', 'The orcas have')} stunned the ${food}. Now they cannot flee`,
  },
  humpback: {
    words: 'singing along',
    one: 'sings along, so worlds wake sooner with less of your song',
    many: 'sing along, so worlds wake sooner with less of your song',
    /** where no world sleeps any more */
    oneAwake: 'sings along, so the ground lights up and geysers answer',
    manyAwake: 'sing along, so the ground lights up and geysers answer',
    /** withYou: you sing as well */
    now(is, { world, withYou }) {
      if (withYou) return `${is('The humpback is', 'The humpbacks are')} singing with you${world ? `. ${world} wakes sooner` : ''}`;
      return `${is('The humpback sings', 'The humpbacks sing')} to ${world ?? 'the ground below'}. Sing along`;
    },
  },
  bluewhale: {
    words: 'calling far out',
    one: 'calls far out, and places that you have not found yet answer',
    many: 'call far out, and places that you have not found yet answer',
  },
  spermwhale: {
    words: 'finding secrets',
    one: 'clicks and shows you the best food, geysers and the deep',
    many: 'click and show you the best food, geysers and the deep',
    now(is, about) {
      return `${is('The sperm whale has', 'The sperm whales have')} found ${secretOf(about)}. Follow the sign`;
    },
  },
  narwhal: {
    words: 'finding holes',
    one: 'finds holes in the ice for you, and it breaks more easily',
    many: 'find holes in the ice for you, and it breaks more easily',
    now(is, { isHole, isBelow }) {
      const found = `${is('The narwhal has', 'The narwhals have')} found ${isHole ? 'a hole in the ice' : 'thin ice'}`;
      if (isHole) return `${found}. ${isBelow ? 'Swim up through it' : 'Dive in there'}`;
      return `${found}. ${isBelow ? 'Swim up' : 'Dive'} at it, and it breaks`;
    },
  },
  whaleshark: {
    words: 'bringing food',
    one: 'draws small life around it, and some of that is food for you',
    many: 'draw small life around them, and some of that is food for you',
    now: (is, { food }) => `${is('The whale shark has', 'The whale sharks have')} brought ${food}, right ahead of you`,
  },
  hammerhead: {
    words: 'knowing the way',
    one: 'knows the currents and takes you faster through open space',
    many: 'know the currents and take you faster through open space',
    now: (is) => `${is('The hammerhead takes', 'The hammerheads take')} you along in a current`,
  },
  manta: {
    words: 'gathering food',
    one: 'circles, and what you have left of a swarm comes together again',
    many: 'circle, and what you have left of a swarm comes together again',
    now: (is, { food }) => `${is('The manta has', 'The mantas have')} gathered the ${food} again. Swim back into it`,
  },
};
const VENTS = { geyser: 'Geyser', volcano: 'Volcano', sparks: 'Fountain of light', whirl: 'Whirl of dust' };
/** what a sperm whale has found, in the middle of a line */
function secretOf({ food, vent, isGas }) {
  if (food) return `plenty of ${food}`;
  if (vent) return withArticle(VENTS[vent]);
  return isGas ? 'the deep clouds' : 'the floor of the sea';
}

/** the name of a food in the middle of a line */
const inside = (name) => name.replace(/^(?!Arctic)./, (letter) => letter.toLowerCase());
const often = (n) => ['never', 'once', 'twice'][n] ?? `${n} times`;

export const animals = {
  animals: {
    heading: 'Swim as',
    you: 'This is you',
    choose: 'Swim as one',
    unknown: 'Not met yet',
    /** how to win its trust. n: calls answered so far, of: how many it takes */
    befriend: (n, of) =>
      n < 1
        ? `Call when it is near and wait for its answer. ${of} answers and it trusts you.`
        : `It has answered ${often(n)}. ${of - n === 1 ? 'One more answer' : of - n + ' more answers'} and it trusts you.`,
    silent: (n, of) =>
      n < 1
        ? `It has no voice, but it feels yours. Call when it is near and see how it turns to you, ${of} times.`
        : `It has turned to you ${often(n)}. ${of - n === 1 ? 'One more time' : of - n + ' more times'} and it trusts you.`,
    /** it hunts the animal that you are, or it flees from it */
    deaf: (you) => `It never answers ${withArticle(you)}. Swim as a humpback whale and call it.`,
    trust: (n, of) => `Trust: ${n} of ${of}`,
    /** what it is good for, also before it trusts you. Its name may still be a secret then */
    helps: (species) => `At your side it ${HELPS[species].one}.`,
    /** some kinds never come along with the animal that you are, but all of them with their own */
    shuns: (species, you) => `It never swims beside ${withArticle(you)}. If you are one of its own kind it ${HELPS[species].one}.`,
  },

  /** what somebody who swims with you does for you */
  helps: {
    /** beside the name on the display */
    words: (species) => HELPS[species].words,
    /** the news when they have joined you. isAwake: nothing sleeps in this sky any more */
    line(species, isAlone, isAwake = false) {
      const { one, many, oneAwake = one, manyAwake = many } = /** @type {any} */ (HELPS[species]);
      return isAlone ? `It ${isAwake ? oneAwake : one}` : `They ${isAwake ? manyAwake : many}`;
    },
    /**
     * The news when you can use it. about: what the act says about it, food by its kind. Null if there is nothing to say
     * @param {string} species @param {boolean} isAlone @param {any} about
     */
    now(species, isAlone, about) {
      const is = (one, many) => (isAlone ? one : many);
      return HELPS[species].now?.(is, { ...about, food: FOOD[about.food] }) ?? null;
    },
  },
  /** the signs to what they have found for you, beside the distance */
  helped: {
    food: (name) => `Plenty of ${inside(name)}`,
    more: (name) => `More ${inside(name)}`,
    vent: (kind, seconds) =>
      seconds > 0 ? `${VENTS[kind]}, ${kind === 'geyser' || kind === 'volcano' ? 'erupts' : 'rises'} in ${seconds} s` : VENTS[kind],
    deep: (isGas) => (isGas ? 'Deep clouds' : 'Floor of the sea'),
    ice: (isHole) => (isHole ? 'Hole in the ice' : 'Thin ice'),
  },

  /** plural for the list of animals around you, and what the logbook tells about each species */
  species: {
    humpback: {
      plural: 'humpback whales',
      home: 'A nomad. It eats in the cold seas and sings in the warm ones.',
      facts: [
        'Humpbacks sing with the larynx while they hold their breath. They probably use the same air again and again.',
        'In the sea it is mostly the males who sing, in the waters where the young are born. One song can last more than twenty minutes, and it changes over the years.',
        'They gulp a whole swarm with a mouthful of water, then press the water out through the baleen.',
        'Mothers and calves talk very quietly, probably so that orcas do not hear them.',
        'The black and white pattern under the tail is as individual as a fingerprint.',
      ],
    },
    bluewhale: {
      plural: 'blue whales',
      home: 'A nomad. It travels from world to world, wherever there is krill.',
      facts: [
        'The largest animal that we know has ever lived, up to about 30 metres long.',
        'Its calls reach up to 188 decibels and lie at the lower edge of what we can hear.',
        'It usually travels alone or in twos. Where there is plenty of krill, a dozen or more can gather.',
        'It gulps krill the way humpbacks do, with a throat that opens like an accordion.',
      ],
    },
    spermwhale: {
      plural: 'sperm whales',
      home: (world) => `Families live in the deep of ${world}. Grown males travel alone.`,
      facts: [
        'Grown males reach 16 metres, females about 11. Swim as a sperm whale and you are a mother.',
        'The slow clicks of males carry about 60 kilometres. With the echo of faster ones sperm whales find squid in the dark.',
        'Families talk in short rhythms of clicks called codas. Each clan has its own.',
        'Now and then a whole group naps upright in the water for a few minutes.',
        'Its blowhole sits at the front of the head and off centre, so the blow leans forward and to the left.',
      ],
    },
    orca: {
      plural: 'orcas',
      home: (world) => `Families live around ${world}. A few packs have no home at all.`,
      facts: [
        'Male orcas grow up to 9 metres long, and their back fin up to 1.8 metres high.',
        'Females have a lower, curved fin. Swim as an orca and you are one of them, with a calf of your own.',
        'Many stay with their mother all their lives, and even grown males help to mind the calves.',
        'Every family has calls of its own, handed down from the old to the young.',
        'The grey patch behind the back fin looks different on every orca.',
      ],
    },
    dolphin: {
      plural: 'dolphins',
      home: (world) => `Lives along the shores of ${world}. Some herds roam the open space.`,
      facts: [
        'Every bottlenose dolphin makes up its own whistle when it is young and uses it like a name.',
        'It sleeps with one half of the brain at a time, and the other half keeps breathing.',
        'Dolphins like to ride the wave that large whales push ahead of them.',
        'They make their clicks in the nose, not in the throat.',
        'A newborn swims about 10 centimetres from its mother. The water she moves carries it along.',
      ],
    },
    narwhal: {
      plural: 'narwhals',
      home: (world) => `Lives in the cold of ${world}.`,
      facts: [
        'The tusk is a tooth. It grows through the upper lip and can reach 3 metres.',
        'Nearly all of those with a tusk are males, but a few females have one too. You are one of them when you swim as a narwhal.',
        'Narwhals have no back fin, which may help them under the ice.',
        'Near the sea floor they swim on their backs most of the time.',
        'Their clicks leave the head in a narrow beam of sound.',
      ],
    },
    whaleshark: {
      plural: 'whale sharks',
      home: 'A nomad. It follows the plankton from one warm world to the next.',
      facts: [
        'The largest fish of all, up to about 18 metres long. It eats plankton and small fish.',
        'It swims with its mouth open and strains the water through pads in front of its gills.',
        'Every whale shark has its own pattern of spots and keeps it for life.',
        'Its young are on their own from birth.',
      ],
    },
    hammerhead: {
      plural: 'hammerheads',
      home: (world) => `Circles the mountains of ${world} by day.`,
      facts: [
        'By day they gather in schools of up to 700. At night they split into small groups or hunt alone.',
        'At night they swim tilted on their side, which probably saves strength.',
        'The wide head carries many small organs that feel the electric fields of hidden prey.',
        'With an eye at each end of the head it sees almost all around and judges distances ahead very well.',
        'They avoid the bubbles of divers. A researcher had to hold his breath to swim among them.',
      ],
    },
    manta: {
      plural: 'manta rays',
      home: (world) => `Lives in the shallows of ${world}.`,
      facts: [
        'Its wings span up to 3.6 metres in the Maldives. A newborn already measures about 1.4 metres.',
        'To feed, mantas line up head to tail, sometimes more than 40 in a row.',
        'When there is plenty of plankton, up to 150 mantas circle in a ring, always the same way round.',
        'It turns one backward loop after another through a swarm of plankton.',
        'The marks on its belly are different on every manta.',
      ],
    },
  },
};
