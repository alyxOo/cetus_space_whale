// The water that you push aside carries along whoever swims with you. So nobody is touched when your nose sweeps round in a turn, when the ground stops you, or when
// somebody comes back to your side in a hurry.
import { max, min } from '../../core/math.js';
import { closeness } from '../steering.js';
import { isWithYou } from './moods.js';

/** @import { Vector3 } from 'three' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

/**
 * So far from your skin the wave begins, in lengths of theirs and of yours. might: whoever is more than so many times as long as you feels less of it, for nobody
 * shoves a whale aside. out: how quickly it lets go whoever is in you already, per second
 */
const WAVE = { theirs: 0.3, yours: 0.05, might: 2, out: 5 };

/**
 * The closer somebody is to your skin, the more of its way toward you the water takes back, and right at the skin all of it. Whoever touches you on purpose gets
 * through
 * @param {Member} member
 * @param {Vector3} own  how fast it swims, as you see it, in units a second
 * @param {Scene} scene
 */
export function rideWave(member, own, dt, scene) {
  const { player } = scene;
  const { group, body, room } = member;
  const { contact } = group;
  member.room = Infinity;
  if (!isWithYou(group) || (contact && contact.b === member && !contact.a)) return;
  const reach = WAVE.theirs * body.length + WAVE.yours * player.length;
  const { gap, x, y, z } = closeness(player, body);
  member.room = gap;
  if (gap > reach) return;
  const comes = room < Infinity ? max(0, room - gap) : 0;
  const itself = min(comes, max(0, -(own.x * x + own.y * y + own.z * z) * dt)); // the rest is what you have done
  const might = min(1, (WAVE.might * player.length) / body.length);
  const back = (itself + (comes - itself) * might) * (1 - max(0, gap) / reach) + max(0, -gap) * min(1, WAVE.out * dt);
  body.position.x += x * back;
  body.position.y += y * back;
  body.position.z += z * back;
  member.room += back;
}
