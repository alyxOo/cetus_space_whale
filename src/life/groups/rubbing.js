// Wild animals that rub on the ground, as they do in the sea to get rid of old skin and of whoever rides along: humpbacks roll head first into sand, orcas
// glide over pebbles on their side, hammerheads flash their belly over sand. One of them leaves its place, goes down, lies there for a while and comes back.
import { Quaternion, Vector3 } from 'three';
import { clamp, damp, lerp, max, smoothstep } from '../../core/math.js';
import { share } from '../steering.js';
import { isBound } from './moods.js';

/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

const FITS = ['sand', 'dust', 'ash', 'snow', 'salt', 'earth', 'leaves']; // what a ground has to be made of, see stuff in world/surfaces.js
const LOW = 1.2; // body lengths above the ground: whoever is lower is there already
const HIGH = 95; // units: and from higher up the way is too long
const TURNS = { humpback: 1, orca: 0.5, hammerhead: 0.3 }; // how far it lies over meanwhile, 1 is on its back
const SPENDS = { down: 0.28, up: 0.8 }; // of the time: until then it gets down, and from then on it comes back
const PRESSES = 0.35; // body lengths. Its place lies so far below the ground, so that it stays there over humps and hollows
const LIES = { at: 0.9, felt: 1.8 }; // half heights of its body from its middle to the ground, and as far away as it still touches it
const FEELS = 4; // how quickly a touch is felt and forgotten, per second
const LANDS = 0.9; // the closer it is the slower it sinks: so many times that way in a second at most
const LIFTS = 12; // how quickly rising ground lifts it, per second

const at = new Vector3();
const undo = new Quaternion();

/** the surface of a sea counts as its ground, but nobody lies down on it */
const isWater = (planet, position) => !!planet.deep && planet.floor(position) < 0;
/**
 * is there a ground close below that it would like to rub on? One that is asleep is frozen hard, and nobody lies down on water
 * @param {Member} member
 * @param {Scene} scene
 */
export function canRub({ group, body }, { world }) {
  const planet = /** @type {any} what else is known about it, see world/bodies/record.js */ (group.body);
  if (!planet || !FITS.includes(planet.stuff) || planet.wake < 1) return false;
  if (isWater(planet, body.position)) return false;
  const high = world.altitude(body.position, planet);
  return high > LOW * group.L && high < HIGH;
}
/** how far it rolls over, to either side */
export const turnOf = ({ group: { species, random } }) => (TURNS[species] ?? 0.3) * (random() < 0.5 ? 1 : -1);

/**
 * moves its place down to the ground and up again
 * @param {Member} member
 * @param {Vector3} place  in the frame of its group, or in yours while it swims with you, is changed
 * @param {Scene} scene
 */
export function layDown(member, place, { world, frame }) {
  const { group, body, whim } = member;
  const { centre, heading } = isBound(group) ? frame : group.frame;
  if (isWater(group.body, body.position)) return void (whim.lasts = 0); // it has come to a coast, so that was it
  const u = clamp(whim.t / whim.lasts);
  const low = smoothstep(0, SPENDS.down, u) * (1 - smoothstep(SPENDS.up, 1, u));
  at.copy(body.position).sub(centre).applyQuaternion(undo.copy(heading).invert());
  place.y = lerp(place.y, at.y - heightOf(body, group.body, world) - PRESSES * group.L, low);
  member.halves = low > 0.9 ? whim.turns : 0;
}
/** just as the ground is drawn, wherever the eye is close enough to see it */
const heightOf = ({ position }, planet, world) => (world.exactAltitude ?? world.altitude)(position, planet);

/**
 * It lies on the ground instead of keeping away from it, and comes down softly
 * @param {Member} member
 */
export function lieDown(member, planet, world, dt) {
  const { body, velocity, whim } = member;
  const high = heightOf(body, planet, world);
  const rest = LIES.at * body.depth;
  member.rubs = damp(member.rubs, whim.turns && high < LIES.felt * body.depth ? 1 : 0, FEELS, dt);
  at.copy(body.position).sub(planet.position).normalize();
  const tooFast = -velocity.dot(at) - max(0, high - rest) * LANDS;
  if (tooFast > 0) velocity.addScaledVector(at, tooFast);
  if (high < rest) body.position.addScaledVector(at, (rest - high) * share(LIFTS, dt));
}
