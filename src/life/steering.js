// How a swimming body turns and keeps off the skin and the fins of others. Pure maths without drawing, so it can be tested.
// This is the way in for the rest of the game, the work is done in steering/.
export { clearance, lookAhead, roomAt } from './steering/clearance.js';
export { copyPose, createGhost, isBull, usualLength } from './steering/ghost.js';
export { createOutline, PART, retrace, trace } from './steering/outline.js';
export { closeness, NOSE, reach, TAIL, taper } from './steering/skin.js';
export { createMotion, share, spinBody, spring, steer, stopTurning } from './steering/turning.js';
