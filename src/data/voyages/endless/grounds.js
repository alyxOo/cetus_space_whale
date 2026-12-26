// What the worlds of an endless sky can be made of: the grounds of world/surfaces.js, with the colours that a sky turns round the colour wheel.
//
// Players share the numbers of their skies, and their logbooks know the worlds by name, so a number has to lead to the same sky for ever.
// Colours and lines may be changed here. Whoever adds an entry, moves one or takes its air away changes all skies.

/**
 * giant: it is a giant, else an ordinary planet. ink: six colours for the recipe. air: as in voyages.js. lines: a world gets one of them
 * @typedef {{ giant?: boolean, ink: string[], air?: { colour: string, height?: number, thick?: number }, lines: string[] }} Ground
 */

/** @type {Object<string, Ground>} */
export const GROUNDS = {
  ocean: {
    ink: ['#1f7a80', '#050c40', '#b4305a', '#a97052', '#6d5363', '#e4e3ee'],
    air: { colour: '#7fd8ff' },
    lines: ['More shore than you could swim in a year.', 'Deep, wide and a little bit salty.'],
  },
  city: {
    ink: ['#14151d', '#3c3d4e', '#ffa952', '#ff598c', '#5acaff', '#ffcd93'],
    air: { colour: '#ff9a70', height: 0.012, thick: 0.45 },
    lines: ['Nobody here has ever found the light switch.', 'The streets are humming before you do.'],
  },
  storms: {
    giant: true,
    ink: ['#04205a', '#175a9c', '#3fb0c4', '#cfeaf2', '#e0608c', '#e8ecf8'],
    air: { colour: '#58c8ff', height: 0.013 },
    lines: ['The weather report is always the same: yes.', 'Every wind here has a name and a temper.'],
  },
  ice: {
    ink: ['#5a6a9c', '#c8d4ee', '#a03a68', '#ff3a9c', '#30c8ff', '#6079ad'],
    lines: ['Quiet above, busy below.', 'Every crack is a letter from the deep.'],
  },
  bands: {
    giant: true,
    ink: ['#5c2a68', '#c8506a', '#e8925a', '#f4d2b0', '#e85a3c', '#f8c4a0'],
    air: { colour: '#ffb0a0', height: 0.012 },
    lines: ['Striped like a towel left in the sun.', 'It turns so slowly that the clouds get bored.'],
  },
  lava: {
    ink: ['#1c181d', '#3a2f36', '#6a5560', '#ff3a08', '#ff8a1c', '#ffd860'],
    air: { colour: '#ff8a5a', height: 0.012, thick: 0.6 },
    lines: ['The floor is lava. All of it.', 'Do not touch. Do sing.'],
  },
  forest: {
    ink: ['#1c6a80', '#06183a', '#8a1c4c', '#d8507c', '#7a6272', '#50ffd0'],
    air: { colour: '#ff9ac8', thick: 0.8 },
    lines: ['The trees whisper about you.', 'Green is only one of the choices.'],
  },
  dunes: {
    ink: ['#c8703a', '#e09a58', '#8a3426', '#c0663c', '#e0b890', '#40d0ff'],
    air: { colour: '#ffb888', height: 0.014, thick: 0.8 },
    lines: ['The sand moves when you blink.', 'Someone combed it, very carefully.'],
  },
  crystal: {
    ink: ['#2c1c5c', '#5838a0', '#30b0c8', '#ff50c0', '#50e0ff', '#e8e8ff'],
    air: { colour: '#b090ff', height: 0.01, thick: 0.4 },
    lines: ['It rings if you knock.', 'Sharp, but in a friendly way.'],
  },
  reef: {
    ink: ['#28c0b8', '#082a6c', '#8af0e0', '#2f8a5c', '#ff6a90', '#ffb070'],
    air: { colour: '#80e0ff' },
    lines: ['Every island thinks it is the first.', 'Shallow, bright and full of gossip.'],
  },
  opal: {
    ink: ['#0a0a14', '#1c1830', '#402a60', '#ff60a0', '#40d0ff', '#ffc060'],
    air: { colour: '#a0a0ff', height: 0.01, thick: 0.4 },
    lines: ['Never the same colour twice.', 'Somebody polished it.'],
  },
  salt: {
    ink: ['#ff3f80', '#1fc4b8', '#ffb52e', '#7a5cf0', '#d8c8d0', '#905448'],
    air: { colour: '#ffc8d8', height: 0.014, thick: 0.5 },
    lines: ['A paint box that tipped over.', 'Tastes better than it sounds.'],
  },
  ember: {
    giant: true,
    ink: ['#1c1016', '#4a2030', '#8a4038', '#c08070', '#ff4a10', '#ffd060'],
    air: { colour: '#ff7a40', height: 0.012, thick: 0.8 },
    lines: ['Bring your own shade.', 'It glows in the dark, all by itself.'],
  },
  eyeball: {
    ink: ['#1f8a98', '#04123c', '#8098bc', '#d4e0ee', '#50a0b8', '#40e0ff'],
    air: { colour: '#80c0ff' },
    lines: ['It watches its star and nothing else.', 'One eye, never closed.'],
  },
  haze: {
    ink: ['#2a1a14', '#0a0808', '#7a4a22', '#b07a3c', '#d0a870', '#ffd080'],
    air: { colour: '#ffa850', height: 0.03, thick: 2.2 },
    lines: ['Fog with a planet in it.', 'You smell it before you see it.'],
  },
  craters: {
    ink: ['#2c2c40', '#7c5c74', '#a07c8c', '#c8a8a8', '#f0dcd8', '#000000'],
    lines: ['It has kept every souvenir.', 'So many holes, so little cheese.'],
  },
};
/** the grounds that a moon can have */
export const MOON_GROUNDS = ['ice', 'lava', 'craters', 'crystal', 'salt', 'opal', 'dunes', 'forest'];
