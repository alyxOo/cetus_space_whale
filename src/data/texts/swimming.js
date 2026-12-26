// What you read while you swim: the controls, lessons, the display, news and directions.

/** how old a calf is, in words. below: they hold up to this age, which runs from 0 to 1 */
const AGES = [
  { below: 0.12, words: 'newborn' },
  { below: 0.4, words: 'still small' },
  { below: 0.8, words: 'half grown' },
  { below: Infinity, words: 'nearly grown' },
];
export const withArticle = (animal) => `${/^[aeio]/i.test(animal) ? 'an' : 'a'} ${animal.toLowerCase()}`;
/** 'The Sun' and 'A pulsar' are names as well, but in the middle of a sentence they have a small letter */
const within = (name) => name.replace(/^(The|An?) /, (article) => article.toLowerCase());
/** something you have pointed at, see play/pointing.js. Places have names of their own, the others are only one of many */
const theOne = ({ kind, name }) =>
  kind === 'world' || kind === 'sight' ? within(name) : `the ${name.toLowerCase().replace('arctic', 'Arctic')}`;
const capital = (text) => text[0].toUpperCase() + text.slice(1);

/** what the swarms are made of, by the kinds in world/swarms/habits.js */
const FOOD = {
  krill: 'krill',
  plankton: 'plankton',
  herring: 'herring',
  sardines: 'sardines',
  cod: 'Arctic cod',
  salmon: 'salmon',
  halibut: 'halibut',
  squid: 'squid',
};
/** 'cod, halibut or squid' */
const oneOf = (kinds) => {
  const names = kinds.map((kind) => FOOD[kind]);
  const last = names.pop();
  return names.length ? `${names.join(', ')} or ${last}` : last;
};

export const swimming = {
  /** the name of a swarm, by its kind */
  food: Object.fromEntries(Object.entries(FOOD).map(([kind, name]) => [kind, capital(name)])),
  /** what a species eats, for the logbook */
  eats: (kinds) => `Here it eats ${oneOf(kinds).replace(' or ', ' and ')}.`,

  /** the controls of each device, [what to press, what it does] */
  controls: {
    keys: (flipped) => [
      ['[W] [A] [S] [D] or arrows', flipped ? 'Steer. W climbs, S dives' : 'Steer. W dives, S climbs'],
      ['[Space]', 'Tap to call, hold to sing'],
      ['[Shift]', 'Hold to swim fast'],
      ['[Q] [E]', 'Tap for half a roll, hold to keep rolling'],
      ['[T]', 'Autopilot'],
      ['Click', 'Mark a world, an animal or food. The autopilot swims there'],
      ['Drag, wheel', 'Look around, closer or farther'],
      ['[C]', 'Camera back to its place'],
      ['[M] [F] [P]', 'Sound, full screen, pause'],
    ],
    touch: () => [
      ['Tap', 'Swim there. Worlds, animals, food and gates close to your finger catch it'],
      ['Drag', 'Steer as you go'],
      ['Two fingers', 'Look around, closer or farther'],
      ['Sing', 'Tap to call, hold to sing'],
      ['Fast', 'Hold to swim fast'],
      ['Curved arrows', 'Tap for half a roll, hold to keep rolling'],
      ['Auto', 'Autopilot'],
    ],
    gamepad: (flipped) => [
      ['Left stick', flipped ? 'Steer. Forward climbs, back dives' : 'Steer. Forward dives, back climbs'],
      ['Right stick', 'Look around. Press it to bring the camera back'],
      ['[A]', 'Tap to call, hold to sing'],
      ['Right trigger', 'Hold to swim fast'],
      ['Shoulder buttons', 'Tap for half a roll, hold to keep rolling'],
      ['[Y]', 'Autopilot'],
      ['[Start]', 'Pause'],
    ],
  },

  /** shown one after another at the right moment, until they are done. any: the same on every device. flipped: see the setting "invert" */
  lessons: {
    steer: {
      keys: (flipped) => (flipped ? '[W] climbs, [S] dives, [A] and [D] turn' : '[W] dives, [S] climbs, [A] and [D] turn'),
      touch: 'Tap where you want to swim',
      gamepad: 'Steer with the left stick',
    },
    look: {
      keys: 'Drag with the mouse to look around',
      touch: 'Drag with two fingers to look around',
      gamepad: 'Look around with the right stick',
    },
    call: {
      keys: 'Tap [Space] to call',
      touch: 'Tap Sing to call',
      gamepad: 'Tap [A] to call',
    },
    sing: {
      keys: 'Hold [Space] to sing',
      touch: 'Hold Sing to sing',
      gamepad: 'Hold [A] to sing',
    },
    /** by the way a species feeds. food: the kind that is close */
    feed: {
      lunge: (food) => `Swim into the ${FOOD[food]}. Your mouth opens by itself`,
      filter: (food) => `Swim through the ${FOOD[food]}. Your mouth opens by itself`,
      snap: (food) => `Swim after the ${FOOD[food]}. Your jaws snap by themselves`,
      suction: (food) => `Swim up to the ${FOOD[food]}. Your mouth sucks them in by itself`,
    },
    fast: {
      keys: 'Hold [Shift] to swim fast',
      touch: 'Hold Fast to swim fast',
      gamepad: 'Hold the right trigger to swim fast',
    },
    roll: {
      keys: 'Tap [Q] or [E] to roll over',
      touch: 'Tap a curved arrow to roll over',
      gamepad: 'Tap a shoulder button to roll over',
    },
    autopilot: {
      keys: 'Press [T] and it swims by itself, to whatever you click',
      touch: 'Tap Auto and it swims by itself',
      gamepad: 'Press [Y] and it swims by itself',
    },
    talk: { any: 'This one is listening. Call it, then wait for its answer' },
    help: {
      keys: 'Tap [Space], and those who swim with you help you at once',
      touch: 'Tap Sing, and those who swim with you help you at once',
      gamepad: 'Tap [A], and those who swim with you help you at once',
    },
    /** what one can do with the ground, the sea and the ice of a world that is awake */
    dive: {
      keys: (flipped) => `This world lets you in. Dive with ${flipped ? '[S]' : '[W]'}`,
      touch: 'This world lets you in. Tap down there to dive',
      gamepad: 'This world lets you in. Dive with the left stick',
    },
    ram: { any: 'There is a sea under this ice. Dive at it as fast as you can, and it breaks' },
    ride: {
      keys: 'Hold [Space] close to a geyser. It answers, and it can throw you up',
      touch: 'Hold Sing close to a geyser. It answers, and it can throw you up',
      gamepad: 'Hold [A] close to a geyser. It answers, and it can throw you up',
    },
    hoop: { any: 'Swim through a loop of fire, and it throws you far out into space' },
    ring: {
      keys: 'Hold [Space] close to a star. It rings like a bell, and its loops rise',
      touch: 'Hold Sing close to a star. It rings like a bell, and its loops rise',
      gamepad: 'Hold [A] close to a star. It rings like a bell, and its loops rise',
    },
    rub: {
      keys: 'Roll about down here with [Q] or [E]',
      touch: 'Roll about down here with a curved arrow',
      gamepad: 'Roll about down here with a shoulder button',
    },
  },

  hud: {
    pause: 'Pause',
    sound: 'Sound',
    autopilot: 'Autopilot',
    auto: 'Auto',
    sing: 'Sing',
    fast: 'Fast',
    rollLeft: 'Roll to the left',
    rollRight: 'Roll to the right',
    song: 'Song',
    view: 'Game view: an animal swimming through space',
    company: 'Swimming with you',
    calf: (age) => `Your calf, ${AGES.find(({ below }) => age < below).words}`,
    badge: 'Autopilot',
    badgeHint: {
      keys: 'Click where it should go, drag to look around',
      touch: 'Tap where it should go', // on a phone there is no room for more
      gamepad: 'Steer any time, it goes on afterwards',
    },
    film: 'Film camera', // gives the camera back
    helm: 'You steer',
    helmHint: 'Let go and the autopilot goes on',
    gate: 'Gate',
    loop: 'Loop of fire',
    fathoms: (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'fathom' : 'fathoms'}`,
    soon: (seconds) => `about ${seconds} s`,
    percent: (n) => `${n}%`,
    full: 'Full song',
    enough: (world) => `Enough to wake ${world}`,
    waking: (world, percent) => `Waking ${world}, ${percent}%`,
    singing: 'Singing',
    /** there is little room beside the song */
    empty: (kinds) => `Eat ${oneOf(kinds).replace('Arctic ', '')}`,
    /** what the mouth is doing, by the way a species feeds */
    mouth: {
      lunge: { open: 'Mouth wide open', full: 'A mouthful of food and water', straining: 'Baleen lets only the water out' },
      filter: { open: 'Straining plankton as you swim', full: 'Swallowing', straining: 'Swallowing' },
      snap: { open: 'Snapping at prey', full: 'Got it', straining: 'Swallowing' },
      suction: { open: 'Sucking in prey', full: 'Got it', straining: 'Swallowing' },
    },
  },

  /** lines of news for the rules of the game */
  news: {
    /** part: what it is of the whale, 'Tail', if it belongs to the story of Cetus */
    asleep: (world, part) => `${world} is ${part ? `the ${part.toLowerCase()} of the Whale, and it is ` : ''}asleep. Sing to it`,
    hungry: (world) => `${world} needs a fuller song. Eat something first`,
    awake: (world) => `${world} is awake`,
    /** what has changed for you there: its sea, its clouds or its ice are frozen hard as long as it sleeps */
    thawed: {
      sea: 'The waters have thawed. You can dive in now',
      gas: 'The clouds let you in now',
      ice: 'The ice can be broken now, and there is a sea below',
    },
    settle: (animals, world) => `${animals} are coming home to ${world}`,
    stop: (animals, world) => `${animals} rest at ${world} on their way`,
    met: (animal) => `You have met ${withArticle(animal)}`,
    answer: (animal) => `The ${animal.toLowerCase()} answers`,
    felt: (animal) => `The ${animal.toLowerCase()} feels your voice and turns to you`,
    friend: (animal) => `The ${animal.toLowerCase()} trusts you. You can now swim as one`,
    /** who: 'Orcas', or 'The whale shark' if it is alone */
    join: (who, isAlone) => `${who} ${isAlone ? 'is' : 'are'} swimming with you`,
    leave: (who, isAlone) => `${who} ${isAlone ? 'is off on its' : 'are off on their'} own way`,
    /** a place that nobody has found yet has answered the call of a blue whale */
    answered: (place) => `${place} has answered. You find it in the logbook now`,
    /** the great moments in the life of your calf */
    calf: {
      born: 'A calf is born. It is yours, and it already swims beside you',
      eats: 'Your calf has eaten by itself for the first time',
      leaves: 'Your calf is grown. It calls one last time and goes its own way',
      stays: 'Your calf is grown. It stays at your side all its life',
      daughter: 'Your daughter is grown. She stays with the family',
      son: 'Your son is grown. He calls one last time and goes his own way',
    },
    edge: 'Nothing but the dark out there. A current turns you round',
    autoOn: 'It swims by itself now',
    autoOff: 'You are steering again',
    /** goal: what you have marked, see play/pointing.js */
    onTheWay: (goal) => (goal.name ? `On the way to ${theOne(goal)}` : 'On the way there'),
    marked: (goal) => `You have marked ${theOne(goal)}. The autopilot would swim there`,
    meteors: 'Look, shooting stars',
    record: 'The golden record of Voyager 1 is playing. The song of a humpback whale is really on it',
    sunlight: 'The light in here fills your song',
  },

  /** directions seen from the animal that you are */
  compass: {
    ahead: 'ahead of you',
    behind: 'behind you',
    left: 'to your left',
    right: 'to your right',
    aheadLeft: 'ahead and to the left',
    aheadRight: 'ahead and to the right',
    behindLeft: 'behind you on the left',
    behindRight: 'behind you on the right',
    above: 'above you',
    below: 'below you',
    andAbove: ', further up',
    andBelow: ', further down',
  },
};
