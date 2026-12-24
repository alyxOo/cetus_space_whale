// How one animal swims to its place: where that place is right now, how fast it has to be to get there, where its nose points, and the stroke that
// takes it along. It never slides sideways and never swims backward.
import { Quaternion, Vector3 } from 'three';
import { abs, clamp, damp, hypot, lerp, max, min, PI, sin, smoothstep } from '../../core/math.js';
import { NOSE, share, steer, TAIL, taper } from '../steering.js';
import { placeInCompany } from './company.js';
import { isBound, moodOf } from './moods.js';
import { placeInShape, shapeOf } from './shapes.js';
import { closeGap } from './touching.js';
import { stray, wave } from './whims.js';

/** @import { Frame } from './frame.js' */
/** @import { Member } from './member.js' */
/** @import { Scene } from './scene.js' */

const FLOW = 34; // units a second: no faster does the water stream past those who swim with you, however fast you are

const wanted = new Vector3(); // where the shape, its ideas and a touch want it to be
const before = new Vector3();
const step = new Vector3();
const wish = new Vector3(); // the speed it would like to have
const water = new Vector3(); // how it moves through the water around it
const nose = new Vector3();
const above = new Vector3();
const slip = new Vector3();
const radial = new Vector3();
const undo = new Quaternion();

/**
 * One step of one animal
 * @param {Member} member
 * @param {Scene} scene
 * @param {Frame} frame  in which its place is measured, that of the group or yours
 */
export function swimMember(member, dt, scene, frame) {
  const { group, body } = member;
  findPlace(member, dt, scene, frame);
  glidePlace(member, dt, scene, frame);
  // the water moves with you when they follow you
  const { carrier } = scene;
  if (group.carried > 0) body.position.addScaledVector(carrier.shift, group.carried);
  const flow = group.carried * min(carrier.speed, FLOW);
  const off = chooseSpeed(member, dt, frame);
  water.copy(member.velocity);
  if (flow > 0) water.addScaledVector(carrier.forward, flow);
  const through = water.length();
  pointNose(member, dt, frame, { off, through });
  swimAhead(member, dt, carrier, { flow, through });
  if (group.body && group.far < 3000) keepAbove(member, group.body, scene.world, dt);
  pose(member, dt, through);
}
