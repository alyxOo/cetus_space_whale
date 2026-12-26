// A mother and her calf: the two bodies at the moment, how old it is, and the water around her, in which the calf swims along as if both stood still.
import { Quaternion } from 'three';
import { abs } from '../../core/math.js';
import { SOCIAL } from '../social.js';
import { createOutline, share, trace } from '../steering.js';
import { growTo, shareAt, temperAt } from './growing.js';

const MEASURE = 0.005; // when it has grown by this share its outline is made anew
const undo = new Quaternion();

/** @typedef {ReturnType<typeof createPair>} Pair */
/** mother, body: two animals (life/animal.js) or ghosts (life/steering.js) of the same species. body is the calf. age: 0..1, see growing.js */
export function createPair(mother, body, age) {
  const lengthAt = (years) => shareAt(mother.species, years) * mother.spec.length;
  growTo(body, lengthAt(age));
  const pair = {
    mother,
    body,
    // both with fins, tail and back fin
    hers: createOutline(mother, true),
    its: createOutline(body, true),
    habits: SOCIAL[mother.species].calf,
    age,
    temper: temperAt(age), // what is different at this age
    L: mother.length, // of its first mother. All its distances are measured by it
    frame: new Quaternion(), // the axes of her water. They turn a little later than she does
    tilt: 0, // how far the calf points its nose up at her
    /** other bodies for the same two, or another female for the calf */
    take(newMother, newBody) {
      growTo(newBody, lengthAt(pair.age));
      Object.assign(pair, { mother: newMother, body: newBody, hers: createOutline(newMother, true), its: createOutline(newBody, true) });
      measured = newBody.length;
    },
    /** it is so old now. True if it has grown so much that others have to measure it again */
    grow(years) {
      if (years === pair.age) return false;
      pair.age = years;
      temperAt(years, pair.temper);
      growTo(pair.body, lengthAt(years));
      if (abs(pair.body.length / measured - 1) < MEASURE) return false;
      measured = pair.body.length;
      pair.its = createOutline(pair.body, true);
      return true;
    },
    /** a jump: the water lies as she does */
    align() {
      pair.frame.copy(pair.mother.heading);
    },
    /** the water turns after her, and both outlines are brought up to date */
    turnAlong(dt) {
      pair.frame.slerp(pair.mother.heading, share(9, dt));
      pair.trace();
    },
    trace() {
      trace(pair.hers);
      trace(pair.its);
    },
    /** a way in the world as a way in her water */
    inward: (way) => way.applyQuaternion(undo.copy(pair.frame).invert()),
    /** a point in the world, seen from her middle */
    seen: (point, out) => pair.inward(out.copy(point).sub(pair.mother.position)),
    /** puts the calf at a point that is seen from her middle */
    put(local) {
      pair.body.position.copy(local).applyQuaternion(pair.frame).add(pair.mother.position);
    },
  };
  let measured = body.length;
  return pair;
}
