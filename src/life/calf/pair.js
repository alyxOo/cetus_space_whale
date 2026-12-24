// A mother and her calf: the two bodies at the moment, and the water around her, in which the calf swims along as if both stood still.
import { Quaternion } from 'three';
import { SOCIAL } from '../social.js';
import { createOutline, share, trace } from '../steering.js';

const undo = new Quaternion();

/** @typedef {ReturnType<typeof createPair>} Pair */
/** mother, body: two animals (life/animal.js) or ghosts (life/steering.js) of the same species. body is the calf */
export function createPair(mother, body) {
  const pair = {
    mother,
    body,
    // both with fins, tail and back fin
    hers: createOutline(mother, true),
    its: createOutline(body, true),
    habits: SOCIAL[mother.species].calf,
    L: mother.length, // of its first mother. All its distances are measured by it
    frame: new Quaternion(), // the axes of her water. They turn a little later than she does
    tilt: 0, // how far the calf points its nose up at her
    /** other bodies for the same two, or another female for the calf */
    take(newMother, newBody) {
      Object.assign(pair, { mother: newMother, body: newBody, hers: createOutline(newMother, true), its: createOutline(newBody, true) });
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
  return pair;
}
