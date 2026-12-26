// What stands on the screens around the game.

const onOrOff = (on) => (on ? 'On' : 'Off');
const LEVELS = { low: 'Low', mid: 'Medium', high: 'High', finest: 'Finest' };
const count = (n, one, many) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
const SLEEPS_AGAIN = 'Start this voyage over? Its worlds fall asleep again. Your logbook stays.';

export const menus = {
  common: {
    back: 'Back',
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
    fullscreen: 'Full screen',
    quit: 'Quit',
  },

  /** The three voyages as the menu describes them. unit: beside the numbers in the corner of the display. count: for a sky that is not loaded, so nobody
   * knows how many worlds it has */
  voyages: {
    heading: 'Choose a voyage',
    cetus: {
      name: 'Cetus',
      line: 'The stars of the Whale have gone dark. Eat to fill your song, then sing them awake.',
      done: (n, total) => `${n} of ${total} worlds awake`,
      unit: 'worlds awake',
      count: (n) => count(n, 'world awake', 'worlds awake'),
      startOver: SLEEPS_AGAIN,
    },
    solar: {
      name: 'Solar system',
      line: 'Swim after a whale song that people have sent to the stars, past all the planets of our Sun. Most of them are painted from real photos.',
      done: (n, total) => `${n} of ${total} worlds visited`,
      unit: 'worlds visited',
      count: (n) => count(n, 'world visited', 'worlds visited'),
      startOver: 'Start this voyage over? You begin at Earth again and none of its worlds counts as visited. Your logbook stays.',
    },
    endless: {
      name: 'Endless sky',
      line: 'Worlds that have never heard a song. The number of a sky always leads back to it, so you can give it to a friend.',
      done: (n, total) => `${n} of ${total} worlds awake`,
      unit: 'worlds awake',
      count: (n) => count(n, 'world awake', 'worlds awake'),
      startOver: SLEEPS_AGAIN,
      number: 'Number of the sky',
      another: 'Another sky',
      named: (seed) => `Sky ${seed}`,
    },
    chosen: 'Chosen',
    choose: 'Choose',
    fresh: 'Start over',
  },

  pause: {
    heading: 'Paused',
    resume: 'Keep swimming',
    watch: 'Let it swim',
    steer: 'Steer it yourself',
    animal: 'Change animal',
    logbook: 'Logbook',
    found: (n, total) => `${n} of ${total}`,
    restart: 'Start this voyage over',
    leave: 'Back to the title',
  },

  settings: {
    heading: 'Settings',
    tabs: { controls: 'Controls', graphics: 'Graphics', sound: 'Sound', file: 'Save file' },
    sound: 'Sound',
    invert: 'Flip up and down',
    calm: 'Calm motion',
    fullscreen: 'Full screen',
    saveFile: 'Save file',
    // a word below some of them
    about: { calm: 'The camera does not shake or lean, and no bright light flashes.' },
  },

  volume: {
    all: 'Everything',
    music: 'Music',
    animals: 'Animals',
    sounds: 'Effects',
    // a word below some of them
    about: { animals: 'Calls and songs, yours as well', sounds: 'Water and grounds, breath, food and gates' },
    percent: (share) => `${Math.round(share * 100)}%`,
    off: 'The sound is off.',
  },

  /** the graphics options, see data/graphics.js */
  graphics: {
    fine: 'Fine tuning',
    quality: 'Quality',
    resolution: 'Resolution',
    detail: 'Detail',
    clouds: 'Gas clouds',
    edges: 'Smooth edges',
    glow: 'Glow',
    shafts: 'Light shafts',
    film: 'Film look',
    brightness: 'Brightness',
    limit: 'Frame limit',
    rate: 'Show frame rate',
    /** the values of every option */
    names: {
      quality: (name) => ({ auto: 'Automatic', low: 'Low', mid: 'Medium', high: 'High', ultra: 'Ultra', own: 'My own mix' })[name],
      resolution: (share) => (share === 'auto' ? 'Automatic' : `${share * 100}%`),
      detail: (level) => LEVELS[level],
      clouds: (level) => LEVELS[level],
      edges: (level) => ({ off: 'Off', some: 'Some', full: 'Full' })[level],
      glow: (level) => ({ off: 'Off', soft: 'Soft', full: 'Full' })[level],
      shafts: onOrOff,
      film: onOrOff,
      brightness: (times) => ({ 0.75: 'Darker', 1: 'Normal', 1.35: 'Brighter', 1.8: 'Brightest' })[times],
      limit: (rate) => (rate ? `${rate}` : 'Off'),
      rate: onOrOff,
    },
    // a word below some of them
    fits: (name) => `Picks ${name} for this device, and draws fewer pixels when it has to stay smooth.`,
    own: 'This is your own mix. Pick one of these to go back to a ready one.',
    pixels: (width, height) => `${width} by ${height} pixels right now`,
    rebuilds: 'Worlds, skins and small animals. A change takes a few seconds.',
    perSecond: (n) => `${n} fps`,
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
    off: 'Your progress stays on this device. A file keeps it safe and takes it to others.',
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

  logbook: {
    heading: 'Logbook',
    story: 'Story',
    worlds: 'Worlds',
    animals: 'Animals',
    phenomena: 'Phenomena',
    found: (n, total) => `${n} of ${total}`,
    hidden: 'Still to find',
    far: (fathoms) => `${fathoms.toLocaleString('en-US')} fathoms`,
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
    comes: 'This one comes to you. Swim on, and look up now and then.', // shooting stars
    livesUnknown: (where) => `Said to live near a place that you have not found yet, ${where}.`,
    roams: 'It roams between the worlds. Listen for its voice.',
    roamsSilent: 'It roams between the worlds, mostly where there is plenty to eat.',
    awaken: 'Sing here, and those who live here come home.',
    heard: 'It has answered the call of a blue whale. You have not been there yet.',
  },

  /** lines: asleep tells how many worlds still sleep */
  finale: {
    cetus: {
      heading: 'The Whale is awake',
      lines: (asleep) => [
        'She can hear, breathe and swim again, and her song holds the worlds in their places. It has changed a little on its way, the way the songs of whales do. Now she sings it like you.',
        asleep ? 'Some worlds are still asleep. She leaves those to you.' : 'Not a single world is asleep any more.',
      ],
    },
    solar: {
      heading: 'You have seen them all',
      lines: () => [
        'Every planet of our Sun, from the hot one to the cold ones. The golden record flies on, and in about 40,000 years it comes near another star.',
        'From whale to whale a song is faster.',
      ],
    },
    endless: {
      heading: 'This sky is awake',
      lines: () => ['It has a song now. None of its worlds will fall.', 'No one else has swum here, unless you give away its number.'],
    },
    keep: 'Keep swimming',
    leave: 'Another voyage',
    /** below each number */
    stats: {
      time: () => 'on the way',
      krill: (n) => (n === 1 ? 'bite taken' : 'bites taken'),
      worlds: (n) => (n === 1 ? 'world' : 'worlds'),
      friends: (n) => (n === 1 ? 'species that trusts you' : 'species that trust you'),
    },
    time: (seconds) =>
      seconds < 3600 ? count(Math.max(1, Math.round(seconds / 60)), 'minute', 'minutes') : `${(seconds / 3600).toFixed(1)} hours`,
  },

  loading: {
    start: 'Waking up',
    facts: [
      'A humpback holds its breath while it sings.',
      'Baleen whales have two blowholes, toothed whales have one.',
      'Of all whales only those with teeth find their way by echo. Humpbacks do not.',
      'Every bottlenose dolphin has a whistle that works like a name.',
      'Sperm whales sometimes nap standing upright in the water.',
      'The tusk of a narwhal is a tooth.',
      'Sound travels more than four times as fast in water as in air.',
      'The constellation Cetus shows the sea monster of a Greek myth. Today it is mostly drawn as a whale.',
      'Humpbacks sometimes swim for miles to chase orcas away from their prey.',
      'A humpback calf swims close to its mother, and they often touch each other with their flippers.',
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
    own: 'Everybody may use, change and share the game itself, under the MIT licence.',
  },
};
