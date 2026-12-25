// The touch of a ground, as you see and hear it: sand, snow, ash or sparks fly up, and something stays behind.
import { clamp, lerp, v3 } from '../../core/math.js';
import { createIceWork } from './grounds/ice.js';
import { createPlumes } from './grounds/plumes.js';
import { createTrail } from './grounds/trail.js';

const LANDS = { soft: 6, hard: 46 }; // units a second straight down for a humpback: the first stirs up nothing by itself, the second as much as there is
const HEARD = 0.12; // the power of a landing that is worth a thump
const SHAKES = [0.08, 0.42]; // how much the camera trembles at a light thump and at the hardest
const USUAL = 30; // units a second at which a humpback slides along
const GLOWS = 1.5; // how much more its skin shines while it rolls about and likes it

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createGrounds({ trip, player, effects, audio }) {
  const plumes = createPlumes(effects);
  const ice = createIceWork({ trip, player, effects, audio });
  let step = 0; // seconds since the last picture
  const middle = v3(); // the way from the middle of the world to the animal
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
        const { view } = player().spec;
        if (touch.stuff === 'ice' && ice.blow(touch)) return; // there is no ground left to land on
        plumes.land(player(), touch, power);
        if (power < HEARD) return;
        audio.land(touch.stuff, power, view);
        trip().view.shake(lerp(...SHAKES, power));
      },
    },
    /** as long as the touch lasts. @param {number} dt */
    update(dt) {
      const { flight, world } = trip();
      const { touch, near, altitude } = flight;
      const animal = player();
      step = dt;
      if (near) world.marks.shade(animal, near, altitude);
      if (near?.ice) near.ice.stir(middle.subVectors(animal.position, near.position), middle.length() - near.radius, animal.length / 2);
      ice.update(dt);
      plumes.stir(animal, touch, dt);
      const { strength, stuff, rub } = touch;
      animal.uniforms.uGlow.value = 1 + GLOWS * rub * strength;
      if (strength <= 0) return trail.stop();
      trail.draw(animal, touch);
      const pace = flight.speed / (USUAL * flight.brisk);
      ice.press(touch, pace, dt);
      audio.scrape(stuff, { strength, pace, size: animal.spec.view, rub });
    },
  };
}
