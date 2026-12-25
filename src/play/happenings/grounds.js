// The touch of a ground, as you see and hear it: sand, snow, ash or sparks fly up, and something stays behind.
import { clamp } from '../../core/math.js';
import { createPlumes } from './grounds/plumes.js';
import { createTrail } from './grounds/trail.js';

const LANDS = { soft: 6, hard: 46 }; // units a second straight down for a humpback: the first stirs up nothing by itself, the second as much as there is

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createGrounds({ trip, player, effects, audio }) {
  const plumes = createPlumes(effects);
  let step = 0; // seconds since the last picture
  const trail = createTrail({
    world: () => trip().world,
    onDrag: (place) => plumes.drag(player(), trip().flight.touch, place, step),
  });
  return {
    /** told by play/flight.js */
    on: {
      /** @param {import('../flight.js').Flight['touch']} touch */
      touch(touch) {
        const { brisk } = trip().flight;
        const power = clamp((touch.hit / brisk - LANDS.soft) / (LANDS.hard - LANDS.soft));
        plumes.land(player(), touch, power);
      },
    },
    /** as long as the touch lasts. @param {number} dt */
    update(dt) {
      const { flight, world } = trip();
      const { touch, near, altitude } = flight;
      const animal = player();
      step = dt;
      if (near) world.marks.shade(animal, near, altitude);
      plumes.stir(animal, touch, dt);
      if (touch.strength > 0) trail.draw(animal, touch);
      else trail.stop();
    },
  };
}
