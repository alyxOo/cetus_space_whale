// Into the sea of a world and out of it, as you see and hear it: the splash, the foam, the fountain of a leap.

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createWaters({ trip, player, effects, audio }) {
  return {
    /** told by play/flight.js */
    on: {
      /** @param {import('../../world/bodies/record.js').Body} body @param {number} speed units a second, straight down */
      plunge(body, speed) {},
      /** @param {import('../../world/bodies/record.js').Body} body @param {number} speed units a second, straight up */
      breach(body, speed) {},
    },
    /** @param {number} dt */
    update(dt) {},
  };
}
