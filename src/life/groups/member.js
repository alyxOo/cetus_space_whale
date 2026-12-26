// One animal of a wild group: its body, its place among the others, and everything that makes it different from them.
import { Vector3 } from 'three';
import { floor, max, TAU } from '../../core/math.js';
import { createMotion } from '../steering.js';

/** @import { Body } from '../steering/ghost.js' */
/** @import { Outline } from '../steering/outline.js' */
/** @import { Motion } from '../steering/turning.js' */
/** @import { Calf } from './calves.js' */
/** @import { Group } from './group.js' */
/** @import { Whim } from './whims.js' */

/**
 * @typedef {object} Member
 * @property {Group} group
 * @property {Body} body
 * @property {number} index     its number in the group
 * @property {number} slot      which place of the shape it has
 * @property {number} u         three chance numbers, 0..1. The shapes make something different of them for everybody
 * @property {number} v
 * @property {number} w
 * @property {number} start     where on a circle it begins
 * @property {number} tempo     of everything it does, 1 is usual
 * @property {number} care      how closely it keeps to its place, 1 is usual
 *
 * how it moves
 * @property {Motion} motion
 * @property {Vector3} velocity through the water around you when it follows, through space otherwise
 * @property {Vector3} course   where it believes the group is heading
 * @property {number} effort    how hard it beats its tail, -1..1
 * @property {number} close     1 while it touches somebody and has to swim precisely
 *
 * its place, in the frame of the group or in yours
 * @property {Vector3} home     its place in the shape
 * @property {Vector3} place    where it wants to be right now
 * @property {Vector3} pace     how fast that place moves
 * @property {number} off       how far it still is from there, in units
 * @property {number} room      units between your skin and its own, after its last step. Infinity while it does not swim with you, see wave.js
 * @property {boolean} isUnder  it is below the surface of a sea, see depths.js
 *
 * what the shape asks of it, see shapes.js
 * @property {Vector3} face
 * @property {Vector3} back
 * @property {number} hold
 * @property {number} halves
 * @property {number} turnedBy  how much of that it has begun to do
 * @property {number} bite
 * @property {boolean} loops    it turns somersaults
 * @property {boolean} outward  its back has to point outward
 * @property {string} sign      something that others could see or hear, for one moment: 'bubbles', 'buzz'
 *
 * keeping clear of others, see avoiding.js. The goals add up until everybody has looked, all in units a second
 * @property {Outline | null} outline
 * @property {Vector3} dodge    out of the way of others, early and softly
 * @property {Vector3} dodgeGoal
 * @property {Vector3} push     the same when it is almost too late
 * @property {Vector3} pushGoal
 *
 * its young, see calves.js
 * @property {Calf | null} calf
 * @property {Outline | null} young  the outline of its calf
 * @property {Member | null} former  who minded the calf before. Until then that one lets it pass closely
 * @property {number} formerUntil
 *
 * its own rhythm and ideas, see whims.js
 * @property {number} rhythm
 * @property {number} stroke
 * @property {Whim} whim the idea it has right now
 * @property {number} rubs      0..1, how firmly it lies on the ground, see rubbing.js
 * @property {number} whimAt    seconds until the next one
 * @property {number} keep      seconds until it may trade its place again
 *
 * eyes, voice and breath
 * @property {number} lookFor   seconds until it looks at something else
 * @property {number} eats      0..1, how far its mouth is open because it eats beside you, see play/company/eating.js
 * @property {number} sounding  seconds that it still sounds
 * @property {number} gesture   falls from 1 to 0 while it answers with its body
 * @property {Vector3} spot     its place when it began to turn a loop
 * @property {Vector3} way      and where its nose pointed then, in the same frame as its place
 * @property {number} still     1 while no water streams past it because it turns somersaults
 * @property {number} breathAt  seconds until it breathes
 * @property {boolean} follows  it will do so because somebody else has
 */

/**
 * @param {Group} group
 * @param {Body} body
 * @returns {Member}
 */
export function createMember(group, body, index) {
  const { random } = group;
  const { own, breath } = group.social;
  return {
    group,
    body,
    index,
    slot: index,
    u: random(),
    v: random(),
    w: random(),
    start: random() * TAU,
    tempo: random.span(0.82, 1.2),
    care: random.span(0.75, 1.2),
    motion: createMotion(),
    velocity: new Vector3(),
    course: new Vector3(0, 0, 1),
    effort: 0,
    close: 0,
    home: new Vector3(),
    place: new Vector3(),
    pace: new Vector3(),
    off: 0,
    room: Infinity,
    isUnder: false,
    face: new Vector3(0, 0, 1),
    back: new Vector3(0, 1, 0),
    hold: 0,
    halves: 0,
    turnedBy: 0,
    bite: 0,
    loops: false,
    outward: false,
    sign: '',
    outline: null,
    dodge: new Vector3(),
    dodgeGoal: new Vector3(),
    push: new Vector3(),
    pushGoal: new Vector3(),
    calf: null,
    young: null,
    former: null,
    formerUntil: 0,
    rhythm: random() * TAU,
    stroke: random() * TAU,
    whim: { t: 0, lasts: 0, ahead: 0, side: 0, up: 0, early: 1, halves: false, turns: 0, mate: null },
    rubs: 0,
    whimAt: random.span(...own.every) * random(),
    keep: 0,
    lookFor: 0,
    eats: 0,
    sounding: 0,
    gesture: 0,
    spot: new Vector3(),
    way: new Vector3(0, 0, 1),
    still: 0,
    breathAt: breath ? random.span(0, breath[1]) : Infinity,
    follows: false,
  };
}

/**
 * any of the others, or itself if it is alone
 * @param {Member} member
 */
export function otherThan({ group: { random, members }, index }) {
  return members[(index + 1 + floor(random() * max(1, members.length - 1))) % members.length];
}
