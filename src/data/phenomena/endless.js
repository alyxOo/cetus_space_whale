// The landmarks that an endless sky can have. world/phenomena/invented.js picks some of the visitors by the number of the sky and finds places for them.
import { grownLandmark } from '../map.js';
import { KINDS } from './kinds.js';

/** some of these. Whoever moves an entry, adds one or takes one away changes the landmarks of all skies */
export const VISITORS = [
  {
    ...KINDS.galaxy,
    name: 'A spiral galaxy',
    facts: [
      'Most large galaxies have a giant black hole in their heart.',
      'Gas that falls toward it can get so hot that it outshines all the stars.',
    ],
  },
  {
    ...KINDS.lens,
    name: 'A gravitational lens',
    facts: [
      'Mass bends light. A heavy cluster works like a lens as large as itself.',
      'When everything stands in one line, a far galaxy appears as a ring.',
    ],
  },
  { ...KINDS.pulsar, name: 'A pulsar' },
  { ...KINDS.supernova, name: 'A supernova remnant' },
  { ...KINDS.auroraField, name: 'A field of curtains' },
  { ...KINDS.protodisc, name: 'A disc of newborn planets' },
  {
    ...KINDS.irregular,
    name: 'A dwarf galaxy',
    facts: ['Dwarf galaxies are the most common kind of galaxy.', 'Large galaxies grow by swallowing them.'],
  },
  { ...KINDS.wormhole, name: 'A wormhole' },
].map(grownLandmark);

/** and always these */
export const COMPANIONS = [
  { ...KINDS.comet, id: 'comet', name: 'A wandering comet' },
  { ...KINDS.meteors, id: 'meteors', name: 'A meteor shower' },
].map(grownLandmark);
