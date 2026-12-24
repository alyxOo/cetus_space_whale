// Every kind of landmark. A maker gets its entry from data/phenomena.js and { random, world }, and returns
// { group, position?, sight, update(dt, eye, player, tell), current?(p, out), room?(p), portal?(p, forward), dispose() }
export { auroraField, auroraOval } from './aurora.js';
export { comet } from './comet.js';
export { earendel, irregular } from './dwarfs.js';
export { galaxy } from './galaxy.js';
export { lens } from './lens.js';
export { meteors } from './meteors.js';
export { miraTail } from './mira-tail.js';
export { protodisc } from './protodisc.js';
export { pulsar } from './pulsar.js';
export { belt, heliopause, hexagon, ioTorus, solarWind } from './solar.js';
export { supernova } from './supernova.js';
export { voyager } from './voyager.js';
export { wormhole } from './wormhole.js';
