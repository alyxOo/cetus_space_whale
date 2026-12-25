// What a wild group is, and how one is made. A group is plain data. Its frame (centre and order) swims through the world, or, while it keeps you
// company, rides along with you. Every member has a place in that frame and swims there by itself. Nothing here draws.
import { Quaternion, Vector3 } from 'three';
import { TAU } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { SPECIES } from '../../data/species.js';
import { SOCIAL } from '../social.js';
import { createGhost, createMotion, steer } from '../steering.js';
import { giveCalf } from './calves.js';
import { settle } from './frame.js';
import { createMember } from './member.js';
import { begin, pickMood } from './moods.js';
import { measure } from './neighbours.js';
import { createTrack } from './track.js';

/** @import { Habits } from '../social.js' */
/** @import { Body, Spec } from '../steering/ghost.js' */
/** @import { Motion } from '../steering/turning.js' */
/** @import { Heard } from './answering.js' */
/** @import { Frame } from './frame.js' */
/** @import { Member } from './member.js' */
/** @import { Task } from './tasks.js' */
/** @import { Contact } from './touching.js' */
/** @import { Track } from './track.js' */

/** @typedef {{ position: Vector3, radius: number }} Planet  see world/world.js */
/**
 * A place in the world where a group can live
 * @typedef {object} Place
 * @property {Vector3} position
 * @property {number} radius
 * @property {Planet | null} [body]   the planet, if there is one
 * @property {boolean | null} [cold]  nomads eat in the cold and rest in the warmth, see homes.js
 */

/**
 * @typedef {object} Group
 * @property {string} id
 * @property {string} species
 * @property {Spec} spec
 * @property {Habits} social    its habits
 * @property {number} seed
 * @property {ReturnType<typeof createRandom>} random
 * @property {Member[]} members
 *
 * how large they are and how much room they take, in units
 * @property {number} L         length of one body
 * @property {number} girth     half the width of one, with a calf at its side
 * @property {number} depth     half the height of one
 * @property {number} fins      how far the side fins reach
 * @property {number} gap       free water that they like between two flanks
 * @property {number} lane      from one neighbour to the next when they swim side by side
 * @property {number} lift      how much higher every other one swims then
 * @property {Vector3} middle   of all its animals
 * @property {number} wide      how far from there the last one swims
 *
 * its own frame: where the group is, where it is heading, and how its places are turned, which follows later
 * @property {Frame} frame      all of these in one
 * @property {Vector3} centre
 * @property {Quaternion} heading
 * @property {Quaternion} order
 * @property {Vector3} rates    how fast the order turns
 * @property {Vector3} forward  forward, up and right follow the heading, see axes()
 * @property {Vector3} up
 * @property {Vector3} right
 * @property {() => void} axes
 * @property {Vector3} ceiling  where the backs point
 * @property {Track} track      the way it has come
 *
 * how it swims
 * @property {Motion} motion
 * @property {number} cruise    calm and hurried speed, in units a second
 * @property {number} dash
 * @property {number} speed     right now
 * @property {Vector3} velocity
 * @property {Vector3} goal     where it is going
 * @property {boolean} dives    it is on its way below the surface of a sea, or swims down there, see depths.js
 * @property {boolean} leaps    it comes up again with all its force
 *
 * where it lives
 * @property {Place} home
 * @property {{ place: Place, body?: Planet } | null} own  the home of a resident, set by life.js
 * @property {Planet | null} body  the planet it swims around right now
 * @property {Place[] | null} route  for a nomad: the worlds on its way, see homes.js
 * @property {number} leg       the one it is at or going to
 * @property {number} way       which way round, 1 or -1
 * @property {number} stay      seconds until it moves on
 * @property {boolean} underway
 *
 * what it is up to
 * @property {string} mood      see moods.js
 * @property {string} shape     see shapes.js
 * @property {number} clock     seconds, runs the shapes
 * @property {number} start     where on a circle around you the first one swims
 * @property {number} since     seconds since the mood began
 * @property {number} lasts     and how long it lasts
 * @property {boolean} reframe  from now on its places are measured in another frame
 *
 * you and them
 * @property {boolean} near     close enough to swim one by one, otherwise they keep their places
 * @property {number} far       distance to your eye
 * @property {number} carried   how much they are swept along with you, 0..1
 * @property {number} exchanges how often they have answered you
 * @property {boolean} friend   they have been travelling with you
 * @property {number} until     the time when they say goodbye
 * @property {number} restless  seconds until they come by again
 * @property {boolean} eager    they have noticed you and are on their way
 * @property {number} aimIn     seconds until they look again where you are
 *
 * what they do for you, see tasks.js and play/company.js
 * @property {Task | null} task  they have left your side for it
 * @property {boolean} leads    they swim ahead of you and show the way
 *
 * what they hear, see answering.js
 * @property {Heard | null} heard  the sound that is on its way to them
 * @property {Vector3} from     where the last danger came from
 * @property {number} replyAt   the time of their answer
 * @property {Member | null} replier  and who gives it
 * @property {number} deaf      until then they do not answer another song
 *
 * what they say, see talking.js
 * @property {number} chatAt    seconds until somebody says something
 * @property {number} calls     how many calls are left of the conversation that is going on
 * @property {Member[]} callers and the two who have it
 *
 * two that touch, see touching.js
 * @property {Contact | null} contact
 * @property {number} touchAt   seconds until the next two
 *
 * so that not everybody has to look at everybody in every frame, see avoiding.js and whims.js
 * @property {number} pair      which two compare their places next
 * @property {number} stamp     the frame in which its animals moved last
 * @property {Float32Array} rests  for each two of them: the time when they have to look at each other again
 * @property {number} watchAt   the same for you
 * @property {WeakMap<Group, number>} passAt  and for each other group
 *
 * notes of life.js
 * @property {boolean} [dressed]  they have drawn bodies
 * @property {number} together  since when two groups swim as one
 * @property {any} guests       how many the second of them are, and where they belong
 * @property {number} aloneUntil  they have just parted from others and join nobody before this moment
 * @property {number} buzzAt    until then nobody hears them catch anything
 */

let nextId = 1;

/**
 * a group without anybody in it yet
 * @returns {Group}
 */
function createEmpty(species, home, seed) {
  const random = createRandom(seed);
  const spec = SPECIES[species];
  const social = SOCIAL[species];
  const L = spec.length;
  const centre = new Vector3();
  const heading = new Quaternion();
  const order = new Quaternion();
  const rates = new Vector3();
  const up = new Vector3(0, 1, 0);
  const ceiling = new Vector3(0, 1, 0);
  const group = {
    id: species + '-' + nextId++,
    species,
    spec,
    social,
    seed,
    random,
    members: [],

    L,
    girth: 0,
    depth: 0,
    fins: 0,
    gap: 0,
    lane: 0,
    lift: 0,
    middle: new Vector3(),
    wide: L,

    frame: { centre, heading: order, rates, up, course: heading, ceiling },
    centre,
    heading,
    order,
    rates,
    forward: new Vector3(0, 0, 1),
    up,
    right: new Vector3(-1, 0, 0),
    axes() {
      group.forward.set(0, 0, 1).applyQuaternion(group.heading);
      group.up.set(0, 1, 0).applyQuaternion(group.heading);
      group.right.set(-1, 0, 0).applyQuaternion(group.heading);
    },
    ceiling,
    track: createTrack(L * 0.5),

    motion: createMotion(),
    cruise: social.cruise * L,
    dash: social.dash * L,
    speed: 0,
    velocity: new Vector3(),
    goal: new Vector3(),
    dives: false,
    leaps: false,

    home,
    own: null,
    body: home.body ?? null,
    route: null,
    leg: 0,
    way: 1,
    stay: 0,
    underway: false,

    mood: 'travel',
    shape: 'loose',
    clock: random() * 100,
    start: random() * TAU,
    since: 0,
    lasts: 0,
    reframe: false,

    near: false,
    far: Infinity,
    carried: 0,
    exchanges: 0,
    friend: false,
    until: 0,
    restless: random.span(25, 60),
    eager: false,
    aimIn: 0,

    task: null,
    leads: false,

    heard: null,
    from: new Vector3(),
    replyAt: Infinity,
    replier: null,
    deaf: 0,

    contact: null,
    touchAt: random.span(4, 12),

    chatAt: random.span(8, 90),
    calls: 0,
    callers: [],

    pair: 0,
    stamp: -1,
    rests: new Float32Array(0),
    watchAt: 0,
    passAt: new WeakMap(),

    dressed: undefined,
    together: 0,
    guests: null,
    aloneUntil: 0,
    buzzAt: 0,
  };
  return group;
}

/** somewhere over the ground of its home, looking along it and not into it */
function takePosition(group) {
  const { random, home, social, motion } = group;
  const start = random.ball().normalize();
  const height = home.body ? home.body.radius + random.span(...social.height) : home.radius * 0.6;
  group.centre.copy(home.position).addScaledVector(start, height);
  if (home.body) group.ceiling.copy(start);
  const along = new Vector3().crossVectors(start, random.ball().normalize()).normalize();
  Object.assign(motion, { most: 3, grip: 2 });
  for (let i = 0; i < 40; i++) steer(group, motion, along, group.ceiling, 0.1);
  Object.assign(motion, { grip: 0.6, level: 0.6 }); // from now on it turns calmly, how fast at most depends on what it is up to
  group.order.copy(group.heading);
  group.goal.copy(group.centre).addScaledVector(group.forward, 200);
}

/**
 * @param {object} options
 * @param {string} options.species
 * @param {number} options.count
 * @param {number} [options.young]  how many of them have a calf. These are cows
 * @param {boolean} [options.bulls]  true: all others are grown males. If nothing is said, everybody is what its seed says
 * @param {Place} options.home
 * @param {number} options.seed
 * @param {(species: string, options: { seed: number, scale?: number, age?: string, bull?: boolean }) => Body} [options.makeBody]  ghosts, unless you want
 *   to see them
 */
export function createGroup({ species, count, young = 0, bulls, home, seed, makeBody = createGhost }) {
  const group = createEmpty(species, home, seed);
  for (let i = 0; i < count; i++) {
    const bull = i < young ? false : bulls;
    const body = makeBody(species, { seed: seed * 31 + i * 7 + 1, scale: (i ? 0.93 : 1.03) + group.random() * 0.05, bull });
    const member = createMember(group, body, i);
    if (i < young && group.social.calf) giveCalf(member, makeBody, seed * 57 + i);
    group.members.push(member);
  }
  measure(group);
  takePosition(group);
  begin(group, pickMood(group));
  settle(group);
  return group;
}
