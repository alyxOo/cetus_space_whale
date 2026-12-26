// What the voyages tell: why the worlds sleep, what each of them remembers when it wakes, and how it ends.
// The whale and her worlds are invented. The facts beside them are true, their sources stand in research/story.md.

export const story = {
  /** told before a voyage begins, page after page. What happens beside each of them stands in play/tale.js */
  openings: {
    cetus: [
      'These stars were once a whale, and she sang. As long as she sang, all the worlds here were awake.',
      'Worlds as close together as these ought to fall into each other. Her song kept them in time, and so they never did.',
      'On a shore far away people heard her and were afraid. They called her a monster, and a hero turned her to stone.',
      'Then it was quiet. Seas froze, lights went out, and the worlds fell asleep. Now they are falling towards each other, so slowly that only a whale can feel it.',
      'But whales learn their songs from each other, and you still know how hers begins. Six worlds keep the rest. Wake them, and her song can hold them all again.',
    ],
    solar: [
      'On the shores of this blue world whales were once called monsters, and people hunted them until hardly any were left.',
      'Then, in 1970, somebody put the songs of humpbacks on a record. Many people heard them for the first time, and wanted the hunt to end.',
      'In 1977 a piece of these songs left for the stars, on a golden record aboard Voyager 1.',
      'Swim after it, past every planet of the Sun. They have moved closer together for you. The real way to Neptune would take a humpback about 70,000 years.',
    ],
    endless: [
      'Nobody has ever sung here. The worlds are asleep, and they are falling towards each other, very slowly.',
      'In the sea a song wanders from whale to whale, right across an ocean. This one has come as far as you.',
      'Sing it to them, and they keep in time with each other. From then on it is their song as well.',
    ],
  },
  next: 'Go on',
  swim: 'Start swimming',
  skip: 'Skip',

  /**
   * The six worlds of Cetus are the body of the whale. stirs: what she can do again as soon as the world is awake, memory: what comes back to it then,
   * facts: what is true about it
   */
  parts: {
    diphda: {
      name: 'Tail',
      stirs: 'The Whale can move her tail again',
      memory: 'When her tail came down on this sea, it rained for a year.',
      facts: ['This star has a second name, Deneb Kaitos. That is Arabic for the tail of the whale.'],
    },
    tauCeti: {
      name: 'Ear',
      stirs: 'The Whale can hear again',
      memory: 'The whole city used to sing back to her, one window after the other. This is where she heard it.',
      facts: [
        'In 1960 people pointed a radio telescope at this star, to find out whether anybody there was calling. It was the first search of its kind.',
      ],
    },
    batenKaitos: {
      name: 'Belly',
      stirs: 'The Whale has her deepest notes back',
      memory: 'Her deepest notes came from in here. The thunder has kept them.',
      facts: ['The Arabic name of this star means the belly of the whale.'],
    },
    mira: {
      name: 'Heart',
      stirs: 'The heart of the Whale beats faster',
      memory: 'All the rest of her had turned to stone, and her heart went on beating.',
      facts: ['This star really beats. It grows and shrinks once in about 332 days.'],
    },
    kaffaljidhma: {
      name: 'Flipper',
      stirs: 'The Whale can stretch out her flipper again',
      memory: 'Somebody small used to swim under this flipper and learned the song there. It was you.',
      facts: [
        'The Arabic name of this star means the cut-short hand.',
        'In the flipper of a whale there are the same kinds of bones as in your arm and your hand.',
      ],
    },
    menkar: {
      name: 'Blowhole',
      stirs: 'The Whale can breathe again',
      memory: 'The great storm is the breath she was holding when she turned to stone. Now she can let it out.',
      facts: ['The name of this star comes from the Arabic word for nostril.', 'The blowholes of a whale are its nostrils.'],
    },
  },

  /** the first song that a world of an endless sky has ever heard, by its ground. See voyages/endless/grounds.js */
  answers: {
    ocean: 'It has never heard a song before. The waves are trying to keep time.',
    city: 'All the windows light up at once. Somebody down there is singing along.',
    storms: 'The thunder waits until you have finished. Then it answers.',
    ice: 'A crack runs once around the whole world. It sounds as if the ice were laughing.',
    bands: 'The clouds have found something to dance to at last.',
    lava: 'The fire hisses along, a little out of tune.',
    forest: 'Every tree has kept a note of it. The wind plays them back.',
    dunes: 'The dunes begin to hum. They have waited a long time for somebody to start.',
    crystal: 'Every crystal rings on its own note. Together they nearly have your song.',
    reef: 'Island after island passes the song on. It comes back with a new ending.',
    opal: 'It shows your song in colours. The deep notes are blue.',
    salt: 'The coloured pools ripple to the beat, each a little later than the one before.',
    ember: 'It glows brighter with every note, as if it had been saving itself for this.',
    eyeball: 'The eye has turned away from its star for the first time. It is looking at you.',
    haze: 'The song gets lost in the fog and comes out on the other side of the world.',
    craters: 'Every crater keeps an echo. It has room for all of them.',
  },

  /** the great sun, see play/rules/sunlight.js. calls: what you hear of it when everything else is done, and inside it what it has to tell in each voyage */
  sun: {
    calls: 'There is still something ringing, over there in the great sun.',
    cetus: 'She was on her way here when she turned to stone. Her last song flew on ahead, and it has been ringing in this sun ever since.',
    endless: 'This sun is hollow like a bell. Whatever you sing in here comes back to you.',
  },

  /** the pages of the logbook that belong to no world. facts: what is true about the story */
  book: {
    opening: 'How it began',
    record: 'The golden record',
    sun: 'The great sun',
    ending: 'How it ends',
    /** as long as they are not known */
    kept: 'A sleeping world keeps this part.',
    flies: 'It is on its way, far beyond the last planet.',
    open: 'That is up to you.',
  },
  truths: {
    cetus: {
      opening: [
        'In the Greek myth of Perseus and Andromeda, Cetus is a sea monster. The writer Lucian tells that it turned to stone before the head of Medusa.',
        'In 58 BC bones forty feet long were shown in Rome. They were said to be those of this monster.',
        'A scholar who read the old descriptions closely came to the conclusion that the monster was a whale.',
        'Seven planets circle the star TRAPPIST-1, closer together than any of ours. They do not collide because their years fit together like the notes of a chord.',
      ],
      ending: ['In the western South Atlantic only about 440 humpbacks were left in 1958. In 2019 there were about 25,000 again.'],
    },
    solar: {
      opening: [
        'The record is called Songs of the Humpback Whale. It is the best-selling record of sounds from nature.',
        'Whaling as a business has been banned since 1986. Only a few countries go on with it.',
        'Compared with its size, the real Earth is about 550 times as far from the Sun as here.',
        'The planets do not fall into the Sun because they are fast. Earth goes round it at about 30 kilometres a second.',
      ],
      record: ['There are two of these records, one on each of the Voyager probes. They also hold greetings in 55 languages.'],
      ending: ['In about 40,000 years Voyager 1 passes the star Gliese 445, at a distance of 1.7 light-years.'],
    },
    endless: {
      opening: [
        'In the South Pacific new songs of humpbacks spread eastwards, from one population to the next.',
        'Worlds really do collide. Our Moon was probably made when one about the size of Mars hit the young Earth.',
      ],
      ending: [],
    },
  },
};
