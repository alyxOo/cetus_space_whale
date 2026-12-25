// The touch of a ground, as you see and hear it: sand, snow, ash or sparks fly up, and something stays behind.

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createGrounds({ trip, player, effects, audio }) {
  return {
    /** told by play/flight.js */
    on: {
      /** @param {import('../flight.js').Flight['touch']} touch */
      touch(touch) {},
    },
    /** as long as the touch lasts. @param {number} dt */
    update(dt) {},
  };
}
