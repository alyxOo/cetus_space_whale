// Every kind of landmark. A maker gets its entry from data/phenomena.js and { random, world }, and returns
// { group, position?, sight?, update(dt, eye, player, tell), current?(p, out), room?(p), portal?(p, forward), dispose() }
//
// group      made by createGroup() in kit.js. Everything else is counted in its space: all places that a maker is given or gives back, its speeds,
//            free space and sight. ../phenomena.js translates. Directions of swimming are those of the world
// position   where it is in the world, for things that travel. The only thing not in the space of the group
// sight      from farther away nobody sees it any more. Large things do without
// current    writes how fast a swimmer at p is carried along into out, which is 0 0 0 before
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
