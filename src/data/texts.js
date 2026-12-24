// Every word on screen. Keys are written in square brackets and drawn as key caps: '[Space]'.
// Elements in index.html name their text with data-text="title.start", data-label does the same for the spoken name.

const count = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const often = (n) => ['never', 'once', 'twice'][n] ?? `${n} times`;
const withArticle = (animal) => `${/^[aeio]/i.test(animal) ? 'an' : 'a'} ${animal.toLowerCase()}`;

export const texts = {
  common: {
    back: 'Back',
    close: 'Close',
    on: 'On',
    off: 'Off',
    yes: 'Yes, start over',
    no: 'No, keep it',
    share: 'Share',
  },

  title: {
    name: 'Cetus, Space whale',
    start: 'Start swimming',
    keep: 'Keep swimming',
    auto: 'Let it swim',
    autoHint: 'It swims by itself. Steer whenever you like.',
    voyage: 'Voyage',
    animal: 'Animal',
    logbook: 'Logbook',
    settings: 'Settings',
    credits: 'Credits',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
  },

  /** the three voyages as the menu describes them. unit: what counts as a world there */
  voyages: {
    heading: 'Choose a voyage',
    cetus: {
      name: 'Cetus',
      line: 'The stars of the Whale have gone dark. Eat krill to fill your song, then sing them awake.',
      done: (n, total) => `${n} of ${total} worlds awake`,
      count: 'worlds awake',
      fresh: 'New voyage',
    },
    solar: {
      name: 'Solar system',
      line: 'Visit the planets of our Sun and their moons. Most of them are painted from real photos of space probes.',
      done: (n, total) => `${n} of ${total} worlds visited`,
      count: 'worlds visited',
      fresh: 'New voyage',
    },
    endless: {
      name: 'Endless sky',
      line: 'A sky that nobody has seen before. Its number always leads back to it, so you can give it to a friend.',
      done: (n, total) => `${n} of ${total} worlds awake`,
      count: 'worlds awake',
      fresh: 'New sky',
      number: 'Number of the sky',
      another: 'Another sky',
      named: (seed) => `Sky ${seed}`,
    },
    chosen: 'Chosen',
    choose: 'Choose',
    fresh: 'Start over',
    freshQuestion: 'Start this voyage over? Its worlds fall asleep again. Your logbook stays.',
  },

  animals: {
    heading: 'Swim as',
    line: 'Animals that trust you let you swim as one of them.',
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
    trust: (n, of) => `Trust: ${n} of ${of}`,
  },

  /** plural for the list of animals around you, and what the logbook tells about each species */
  species: {
    humpback: {
      plural: 'humpback whales',
      home: 'A nomad. It eats in the cold seas and sings in the warm ones.',
      facts: [
        'Humpbacks sing with the larynx while they hold their breath. They probably use the same air again and again.',
        'Males sing on the breeding grounds. One song can last more than twenty minutes, and it changes over the years.',
        'They gulp a whole swarm with a mouthful of water, then press the water out through the baleen.',
        'Mothers and calves talk very quietly, probably so that orcas do not hear them.',
        'The black and white pattern under the tail is as individual as a fingerprint.',
      ],
    },
    bluewhale: {
      plural: 'blue whales',
      home: 'A nomad. It travels from world to world, wherever there is krill.',
      facts: [
        'The largest animal that we know has ever lived, up to about 30 meters long.',
        'Its calls reach up to 188 decibels and lie at the lower edge of what we can hear.',
        'It usually travels alone or in twos. Where there is plenty of krill, a dozen or more can gather.',
        'It gulps krill the way humpbacks do, with a throat that opens like an accordion.',
      ],
    },
    spermwhale: {
      plural: 'sperm whales',
      home: (world) => `Families live in the deep of ${world}. Grown males travel alone.`,
      facts: [
        'Its clicks carry about 60 kilometers. With their echo it finds squid in the dark.',
        'Families talk in short rhythms of clicks called codas. Each clan has its own.',
        'Now and then a whole group naps upright in the water for a few minutes.',
        'Its blowhole sits at the front of the head and off center, so the blow leans forward and to the left.',
      ],
    },
    orca: {
      plural: 'orcas',
      home: (world) => `Families live in the rough waters of ${world}. A few packs have no home at all.`,
      facts: [
        'Male orcas grow up to 9 meters long, and their back fin up to 1.8 meters high.',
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
        'A newborn swims about 10 centimeters from its mother. The water she moves carries it along.',
      ],
    },
    narwhal: {
      plural: 'narwhals',
      home: (world) => `Lives in the cold waters of ${world}.`,
      facts: [
        'The tusk is a tooth. It grows through the upper lip and can reach 3 meters.',
        'Narwhals have no back fin, which may help them under the ice.',
        'Near the sea floor they swim on their backs most of the time.',
        'Their clicks leave the head in a narrow beam of sound.',
      ],
    },
    whaleshark: {
      plural: 'whale sharks',
      home: 'A nomad. It follows the plankton from one warm world to the next.',
      facts: [
        'The largest fish of all, up to about 18 meters long. It eats plankton and small fish.',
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
        'Its wings span up to 3.6 meters in the Maldives. A newborn already measures about 1.4 meters.',
        'To feed, mantas line up head to tail, sometimes more than 40 in a row.',
        'When there is plenty of plankton, up to 150 mantas circle in a ring, always the same way round.',
        'It turns one backward loop after another through a swarm of plankton.',
        'The marks on its belly are different on every manta.',
      ],
    },
  },

  pause: {
    heading: 'Paused',
    resume: 'Keep swimming',
    animal: 'Swim as another animal',
    logbook: 'Logbook',
    restart: 'Start this voyage over',
    restartQuestion: 'Start this voyage over? Its worlds fall asleep again. Your logbook stays.',
    leave: 'Back to the title',
    controls: 'Controls',
  },

  settings: {
    heading: 'Settings',
    auto: 'Autopilot',
    sound: 'Sound',
    sharpness: 'Picture',
    sharpnessNames: { auto: 'Automatic', full: 'Sharpest', low: 'Fastest' },
    invert: 'Flip up and down',
    calm: 'Calm motion',
    fullscreen: 'Full screen',
    saveFile: 'Save file',
  },

  /** the row about the save file in the settings */
  save: {
    kind: 'Save file', // the kind of file, for the dialog of the browser
    question: 'Do you have a save file from before? Load it first. A new one could replace it.',
    makeNew: 'No, make a new one',
    automatic: 'Automatic',
    now: 'Download now',
    load: 'Load a file',
    // what happens with the file, depending on the switch and on what the browser allows
    off: 'Your progress stays in this browser. A file keeps it safe and takes it to other devices.',
    forgets: 'This browser forgets your progress when you close the page. A file keeps it.',
    inFile: (name) => `Your progress is always in ${name}.`,
    asks: 'Your browser asks for the file again when you start swimming.',
    inDownloads: 'When you pause after something new, a file lands in your downloads.',
    lost: 'Your file cannot be reached, so new ones land in your downloads.',
    cannot: 'Files cannot be saved here. Copy this text to keep it, or paste one to load it.',
    unsure: 'No file arrived? Copy this text to keep it, or paste one to load it.',
    // what has just happened
    saved: 'Saved to your downloads.',
    noPlace: 'No place was chosen, so it stays off.',
    notSaved: 'No file was saved.',
    offNow: 'No file was saved, so the save file is off now.', // also on the title
    tooSoon: 'That was too quick. Try again in a moment.',
    loaded: ({ awake, visited, friends }) =>
      `Loaded: ${
        [
          awake && count(awake, 'world awake', 'worlds awake'),
          visited && count(visited, 'world visited', 'worlds visited'),
          friends && count(friends, 'friend', 'friends'),
        ]
          .filter(Boolean)
          .join(', ') || 'a voyage that has only just begun'
      }`,
    foreign: 'This is not a save of this game. Nothing was changed.',
    broken: 'This save is damaged. Nothing was changed.',
    large: 'This is too large for a save of this game. Nothing was changed.',
    newer: 'This save comes from a newer version of the game. Load the page again and try once more.',
    text: 'Your save as text',
    copy: 'Copy the text',
    copied: 'Copied. Now paste it somewhere safe.',
    copyYourself: 'The text is marked. Please copy it yourself.',
  },

  /** the controls of each device, [what to press, what it does] */
  controls: {
    mouse: (flipped) => [
      ['Mouse', flipped ? 'Steer. Up swims down, down swims up' : 'Point where you want to swim'],
      ['[W] [A] [S] [D]', flipped ? 'Or steer with keys. W climbs, S dives' : 'Or steer with keys. W dives, S climbs'],
      ['Left button or [Space]', 'Tap to call, hold to sing'],
      ['Right button or [Shift]', 'Swim fast'],
      ['[Q] [E]', 'Tap for half a roll, hold to keep rolling'],
      ['[T]', 'Autopilot'],
      ['[M] [F] [P]', 'Sound, full screen, pause'],
    ],
    touch: () => [
      ['Tap', 'Swim there. Worlds, animals, food and gates close to your finger catch it'],
      ['Drag', 'Steer as you go'],
      ['Sing', 'Tap to call, hold to sing'],
      ['Fast', 'Hold to swim fast'],
      ['Curved arrows', 'Tap for half a roll, hold to keep rolling'],
      ['Auto', 'Autopilot'],
    ],
    gamepad: (flipped) => [
      ['Left stick', flipped ? 'Steer. Forward climbs, back dives' : 'Steer. Forward dives, back climbs'],
      ['[A]', 'Tap to call, hold to sing'],
      ['Right trigger', 'Swim fast'],
      ['Shoulder buttons', 'Tap for half a roll, hold to keep rolling'],
      ['[Y]', 'Autopilot'],
      ['[Start]', 'Pause'],
    ],
  },

  /** shown one after another at the right moment, until they are done. any: the same on every device */
  lessons: {
    steer: {
      mouse: 'Point where you want to swim',
      keys: '[W] dives, [S] climbs, [A] and [D] turn',
      touch: 'Tap where you want to swim',
      gamepad: 'Steer with the left stick',
    },
    call: {
      mouse: 'Click to call',
      keys: 'Tap [Space] to call',
      touch: 'Tap Sing to call',
      gamepad: 'Tap [A] to call',
    },
    sing: {
      mouse: 'Hold the left button to sing',
      keys: 'Hold [Space] to sing',
      touch: 'Hold Sing to sing',
      gamepad: 'Hold [A] to sing',
    },
    feed: { any: 'Swim into the krill. Your mouth opens by itself' },
    fast: {
      mouse: 'Hold the right button or [Shift] to swim fast',
      keys: 'Hold [Shift] to swim fast',
      touch: 'Hold Fast to swim fast',
      gamepad: 'Hold the right trigger to swim fast',
    },
    roll: {
      mouse: 'Tap [Q] or [E] to roll over',
      keys: 'Tap [Q] or [E] to roll over',
      touch: 'Tap a curved arrow to roll over',
      gamepad: 'Tap a shoulder button to roll over',
    },
    autopilot: {
      mouse: 'Press [T] and it swims by itself',
      keys: 'Press [T] and it swims by itself',
      touch: 'Tap Auto and it swims by itself',
      gamepad: 'Press [Y] and it swims by itself',
    },
    talk: { any: 'This one is listening. Call it, then wait for its answer' },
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
    calf: 'Your calf',
    badge: 'Autopilot',
    badgeHint: 'Steer any time, it goes on afterwards',
    helm: 'You steer',
    helmHint: 'Let go and the autopilot goes on',
    gate: 'Gate',
    food: { krill: 'Krill', fish: 'Small fish', squid: 'Squid' },
    fathoms: (n) => `${n.toLocaleString('en-US')} fathoms`,
    soon: (seconds) => `about ${seconds} s`,
    percent: (n) => `${n} %`,
    full: 'Full song',
    enough: (world) => `Enough to wake ${world}`,
    waking: (world, percent) => `Waking ${world}, ${percent} %`,
    singing: 'Singing',
    empty: 'Krill fills your song',
    /** what the mouth is doing, by the way a species feeds */
    mouth: {
      lunge: { open: 'Mouth wide open', full: 'A mouthful of krill and water', straining: 'Baleen strains out the krill' },
      filter: { open: 'Straining plankton as you swim', full: 'Swallowing', straining: 'Swallowing' },
      snap: { open: 'Snapping at prey', full: 'Got it', straining: 'Swallowing' },
      suction: { open: 'Sucking in prey', full: 'Got it', straining: 'Swallowing' },
    },
  },

  /** lines of news for the rules of the game */
  news: {
    asleep: (world) => `${world} is asleep. Sing to it`,
    hungry: (world) => `${world} needs a fuller song. Eat some krill first`,
    awake: (world) => `${world} is awake`,
    settle: (animals, world) => `${animals} are coming home to ${world}`,
    stop: (animals, world) => `${animals} rest at ${world} on their way`,
    visited: (world) => `${world} is in your logbook`,
    met: (animal) => `You have met ${withArticle(animal)}`,
    answer: (animal) => `The ${animal.toLowerCase()} answers`,
    felt: (animal) => `The ${animal.toLowerCase()} feels your voice and turns to you`,
    friend: (animal) => `The ${animal.toLowerCase()} trusts you. You can now swim as one`,
    join: (animals) => `${animals} are swimming with you`,
    leave: (animals) => `${animals} are off on their own way`,
    back: (animals) => `${animals} are back`,
    edge: 'Nothing but the dark out there. A current turns you round',
    autoOn: 'It swims by itself now',
    autoOff: 'You are steering again',
    saved: 'Your voyage is saved',
    meteors: 'Look up, shooting stars',
    record: 'The golden record of Voyager 1 is playing. The song of a humpback whale is really on it',
  },

  logbook: {
    heading: 'Logbook',
    worlds: 'Worlds',
    animals: 'Animals',
    phenomena: 'Phenomena',
    found: (n, total) => `${n} of ${total}`,
    unknown: 'Not found yet',
    awake: 'Awake',
    asleep: 'Asleep',
    seen: 'Found',
    friend: 'Trusts you',
    met: 'Met',
    course: 'Swim there',
    list: 'Back to the list',
    pick: 'Pick an entry to read what you know about it.',
    chart: 'Chart of this voyage seen from above. The arrow is you.',
    /** where to look. where: from texts.compass, far: a rounded number of fathoms */
    lookLater: 'Open the logbook while you swim, and it tells you where to look.',
    look: (where, far) => `Look ${where}, about ${far.toLocaleString('en-US')} fathoms from here.`,
    livesUnknown: (where) => `Said to live near a place that you have not found yet, ${where}.`,
    roams: 'It roams between the worlds. Listen for its voice.',
    roamsSilent: 'It roams between the worlds, mostly where there is plenty to eat.',
    awaken: 'Sing here, and the ones that live here come home.',
  },

  /** directions seen from the animal that you are */
  compass: {
    here: 'right here',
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

  finale: {
    cetus: { heading: 'The Whale is awake', line: 'From out here its stars draw a whale again. There is more to find on the way back.' },
    solar: {
      heading: 'You have seen them all',
      line: 'Every planet of our Sun, from the hot one to the cold ones. They will be there when you come back.',
    },
    endless: { heading: 'This sky is awake', line: 'No one else has swum here, unless you give away its number.' },
    keep: 'Keep swimming',
    leave: 'Another voyage',
    stats: { time: 'on the way', krill: 'krill eaten', worlds: 'worlds', friends: 'species that trust you' },
    time: (seconds) =>
      seconds < 3600 ? count(Math.max(1, Math.round(seconds / 60)), 'minute', 'minutes') : `${(seconds / 3600).toFixed(1)} hours`,
  },

  loading: {
    start: 'Waking up',
    facts: [
      'A humpback holds its breath while it sings.',
      'Baleen whales have two blowholes, toothed whales have one.',
      'Only toothed whales find their way by echo. Humpbacks do not.',
      'Every bottlenose dolphin has a whistle that works like a name.',
      'Sperm whales sometimes nap standing upright in the water.',
      'The tusk of a narwhal is a tooth.',
      'Sound travels more than four times faster in water than in air.',
      'The constellation Cetus shows the sea monster of a Greek myth. Today it is mostly drawn as a whale.',
      'Humpbacks sometimes swim for miles to chase orcas away from their prey.',
      'A humpback calf swims so close to its mother that they almost touch.',
      'Whale sharks are fish. They breathe through gills and never come up for air.',
      'Tau Ceti, a star in the Whale, is only about 12 light-years away.',
    ],
  },

  lost: {
    heading: 'The picture is gone',
    webgl:
      'This game needs WebGL 2, and this browser does not offer it. A current Firefox, Chrome, Edge or Safari with hardware acceleration switched on should do.',
    context: 'The graphics card took a break. Your voyage is saved. Load the page again to go on.',
    other: 'Something went wrong while the sky was being painted. Load the page again to try once more.',
    reload: 'Load the page again',
  },

  credits: {
    heading: 'Credits',
    line: 'The animals, their voices, the music and the worlds of Cetus are computed by the page itself. These things come from others, with thanks.',
    /** [what, who, licence, address] */
    list: [
      [
        'Maps of Jupiter, Saturn, Ganymede and Triton',
        'Celestia: Askaniy Anpilogov, NASA/JPL-Caltech, Björn Jónsson, SwRI/MSSS, Brian Swift, ASI/USGS',
        'CC BY 3.0',
        'https://creativecommons.org/licenses/by/3.0/',
      ],
      [
        'Map of Io',
        'ItzImcool, AstroChara, NASA/JPL/SwRI/MSSS, Gerald Eichstädt, Jason Perry, John Rogers, USGS',
        'CC BY 4.0',
        'https://creativecommons.org/licenses/by/4.0/',
      ],
      ['Map of Neptune', 'ItzImcool, NASA/JPL', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'],
      [
        'Maps of Mercury, Venus, Earth, the Moon and Mars, with their heights',
        'Solar System Scope',
        'CC BY 4.0',
        'https://www.solarsystemscope.com/textures/',
      ],
      ['Maps of Europa and Enceladus', 'NASA 3D Resources', 'Free to use', 'https://nasa3d.arc.nasa.gov/'],
      ['three.js, the 3D library', 'The three.js authors', 'MIT licence', 'https://threejs.org/'],
      [
        'The typefaces Exo 2 and Mr Dafoe',
        'Natanael Gama, Alejandro Paul (Sudtipos)',
        'SIL Open Font License 1.1',
        'https://openfontlicense.org/',
      ],
    ],
    changes: 'The maps were scaled, sharpened and lit anew for this game.',
  },
};

/** 'Tap [Space] to call' as pieces: { key: 'Space' } or { text: 'to call' } */
export const pieces = (line) =>
  line
    .split(/(\[[^\]]+\])/)
    .filter(Boolean)
    .map((part) => (part[0] === '[' ? { key: part.slice(1, -1) } : { text: part }));
