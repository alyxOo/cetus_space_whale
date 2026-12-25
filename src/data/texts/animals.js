// What the logbook and the menus say about the animals.
import { withArticle } from './swimming.js';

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
