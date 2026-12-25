// What all groups know about you and the world around them, worked out once per frame.
import { Quaternion, Vector3 } from 'three';
import { max } from '../../core/math.js';
import { PART, retrace, share } from '../steering.js';
import { createTrack } from './track.js';

/** @import { Body } from '../steering/ghost.js' */
/** @import { Outline } from '../steering/outline.js' */
/** @import { Frame } from './frame.js' */
/** @import { Group } from './group.js' */
/** @import { Member } from './member.js' */
/** @import { Track } from './track.js' */

/** near a planet you do 100 to 400 units a second. In the open you are far too quick for anybody who is not with you already */
export const TOO_FAST = 700;
const QUIET = 15; // seconds from one conversation in the wild to the next
const FOLLOWS = 1.7; // how briskly your frame follows your turns, per second
const JUMP = 60000; // units a second. The widest space makes you 20 000 fast, and with a gate behind you 50 000. Whatever is faster is a jump

/**
 * What life.js makes of it when the animals do something that you may see or hear
 * @typedef {object} Events
 * @property {(member: Member, group: Group) => void} answer
 * @property {(group: Group) => void} join
 * @property {(member: Member, group: Group) => void} leave
 * @property {(member: Member, group: Group, kind: string) => void} chat  kind: call, song or click
 * @property {(body: Body) => void} breathe
 * @property {(member: Member, group: Group, sign: string) => void} sign  sign: bubbles or buzz
 * @property {(body: Body, planet: any, how: { isIn: boolean, speed: number }) => void} splash  it has gone into the sea of a planet or come out of it. speed:
 *   straight down or up, in units a second
 */
/**
 * How you move, and the water around you
 * @typedef {object} Carrier
 * @property {Vector3} shift     your way in this frame
 * @property {Vector3} velocity
 * @property {Vector3} forward
 * @property {number} speed
 */
/**
 * Your body as others have to reckon with it, in units
 * @typedef {object} You
 * @property {string} species
 * @property {number} length
 * @property {number} girth
 * @property {number} depth
 * @property {number} fins       how far your side fins reach
 * @property {number} top        how far everything reaches above you
 * @property {number} room       how far your side reaches, calf included
 * @property {Track} track       the way you have come
 * @property {Frame} frame
 */
/** @typedef {ReturnType<typeof createScene>} Scene */

/**
 * Call follow(dt, player, calf) first in every frame, with your animal after it has moved
 * @param {{ altitude: (place: Vector3, body: any) => number, nearest?: (place: Vector3) => any, clearance?: (place: Vector3, body: any) => number,
 *   sunk?: (place: Vector3, body: any) => number, headroom?: (place: Vector3, body: any) => number }} world  see world/world.js
 * @param {Partial<Events>} events  may be filled in later, before the first group moves
 */
export function createScene(world, events) {
  /** @type {Group | null} */
  let speaker = null;
  let spokenAt = -Infinity;
  /** @type {Body | null} */
  let known = null; // whoever was you in the last frame. scene.player may be somebody else already
  const last = new Vector3(); // and where
  const before = new Quaternion();
  const turn = new Quaternion();
  const heading = new Quaternion();
  const up = new Vector3(0, 1, 0);
  /** @type {Frame} */
  const frame = { centre: new Vector3(), heading, rates: new Vector3(), up, course: heading, ceiling: up };
  /** @type {Carrier} */
  const carrier = { shift: new Vector3(), velocity: new Vector3(), forward: new Vector3(0, 0, 1), speed: 0 };
  /** @type {You} */
  const you = { species: '', length: 12, girth: 1.4, depth: 1.4, fins: 5, top: 1.4, room: 1.4, track: createTrack(1.5), frame };

  const scene = {
    time: 0,
    stamp: 0, // counts the frames
    world,
    events,
    eye: new Vector3(),
    /** @type {Body | null} */
    player: null,
    /** @type {Body | null} */
    calf: null,
    carrier,
    frame,
    you,
    /** @type {{ you: Outline | null, young: Outline | null }} yours and that of your calf */
    outlines: { you: null, young: null },
    /** @type {any} the planet that you are close to */
    planet: null,
    /** @type {Group[]} the groups that swim one by one at the moment */
    near: [],
    /** @type {{ animal: Body | null, until: number }} who can be heard right now */
    loud: { animal: null, until: 0 },
    /** true if this one may begin to talk: whoever is having a conversation goes on, everybody else waits until it is quiet */
    mayTalk: (who) => who === speaker || scene.time - spokenAt > QUIET,
    /** Has somebody been put somewhere else? way: how far it has come in dt seconds. A jump is no swimming */
    isJump: (way, dt) => way.length() > JUMP * dt + 50,
    spoke(who) {
      speaker = who;
      spokenAt = scene.time;
    },
    /**
     * @param {number} dt
     * @param {Body} player
     * @param {Body | null} calf
     */
    follow(dt, player, calf) {
      scene.time += dt;
      scene.stamp++;
      forgetTheGone();
      if (known !== player) {
        known = player;
        last.copy(player.position);
        heading.copy(player.heading);
      }
      scene.player = player;
      scene.calf = calf;
      moveCarrier(dt, player);
      turnFrame(dt, player);
      you.track.move(player.position, player.forward);
      scene.outlines.you = retrace(scene.outlines.you, player, dt);
      scene.outlines.young = calf ? retrace(scene.outlines.young, calf, dt) : null;
      takeSize(player, calf);
    },
  };

  /** groups that have become one with others, or that nobody moves any more */
  function forgetTheGone() {
    const { near, stamp } = scene;
    for (let i = near.length; i--;) if (!near[i].members.length || near[i].stamp < stamp - 90) near.splice(i, 1);
  }
  function moveCarrier(dt, player) {
    carrier.shift.copy(player.position).sub(last);
    if (scene.isJump(carrier.shift, dt)) carrier.shift.set(0, 0, 0);
    last.copy(player.position);
    carrier.velocity.copy(carrier.shift).divideScalar(max(dt, 1e-4));
    carrier.speed = carrier.velocity.length();
    carrier.forward.copy(player.forward);
  }
  /** it follows you softly, or whoever swims far out would have to jump whenever you turn */
  function turnFrame(dt, player) {
    before.copy(heading);
    heading.slerp(player.heading, share(FOLLOWS, dt));
    turn.copy(before).invert().multiply(heading);
    const rate = 2 / max(dt, 1e-4); // the numbers of a small turn are half of its angles
    frame.rates.set(turn.x * rate, turn.y * rate, turn.z * rate);
    frame.centre.copy(player.position);
    up.set(0, 1, 0).applyQuaternion(heading);
  }
  function takeSize({ species, length, girth, depth }, calf) {
    Object.assign(you, { species, length, girth, depth, fins: 0, top: 0 });
    const { rest } = scene.outlines.you;
    for (let i = 0; i < rest.length; i += PART) {
      you.fins = max(you.fins, rest[i + 3]);
      you.top = max(you.top, rest[i + 1] + rest[i + 4]);
    }
    you.room = girth + (calf ? 2 * calf.girth + 0.07 * length : 0);
  }
  return scene;
}
