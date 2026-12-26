// The touch of a ground, as you see and hear it: sand, snow, ash or sparks fly up, and something stays behind.
import { clamp, lerp, v3 } from '../../core/math.js';
import { createIceWork } from './grounds/ice.js';
import { createPlumes, heatAt } from './grounds/plumes.js';
import { createTrail } from './grounds/trail.js';

const LANDS = { soft: 6, hard: 46 }; // units a second straight down for a humpback: the first stirs up nothing by itself, the second as much as there is
const HEARD = 0.12; // the power of a landing that is worth a thump
const SHAKES = [0.08, 0.42]; // how much the camera trembles at a light thump and at the hardest
const USUAL = 30; // units a second at which a humpback slides along
const GLOWS = 1.5; // how much more its skin shines while it rolls about and likes it
const SEEN = 600; // units. So far away one sees the dust of others

/** trip(): the voyage that is loaded. player(): the animal that you are */
export function createGrounds({ trip, player, effects, audio }) {
  const sun = () => trip().world.sun.position;
  const plumes = createPlumes(effects, sun);
  const others = createPlumes(effects, sun);
  const ice = createIceWork({ trip, player, effects, audio });
  let step = 0; // seconds since the last picture
  const middle = v3(); // the way from the middle of the world to the animal
  /** how a wild animal touches the ground @type {import('../flight.js').Flight['touch']} */
  const rubbed = { strength: 0, place: v3(), up: v3(), body: null, stuff: 'sand', hit: 0, rub: 1 };
  const trail = createTrail({
    world: () => trip().world,
    onDrag: (place) => plumes.drag(player(), trip().flight.touch, place, step),
  });
  /** wild animals rub on the ground too now and then, see life/groups/rubbing.js, and it answers them as it answers you */
  function stirForOthers(dt) {
    for (const { near, far, body, members } of trip().life?.groups ?? []) {
      if (!near || !body || far > SEEN) continue;
      for (const { rubs, body: animal } of members) {
        if (rubs < 0.15) continue;
        rubbed.up.subVectors(animal.position, body.position).normalize();
        rubbed.place.copy(animal.position).addScaledVector(rubbed.up, -animal.depth);
        others.stir(animal, Object.assign(rubbed, { strength: rubs, body, stuff: body.stuff }), dt);
      }
    }
  }
  return {
    /** told by play/flight.js */
    on: {
      /** @param {import('../flight.js').Flight['touch']} touch */
      touch(touch) {
        const { brisk } = trip().flight;
        const power = clamp((touch.hit / brisk - LANDS.soft) / (LANDS.hard - LANDS.soft));
        const { view } = player().spec;
        const { stuff, body } = touch;
        const isIce = stuff === 'ice' || (!!body.ice && stuff === body.stuff); // snow lies on the shell of some worlds. The floor below it is sand
        if (isIce && ice.blow(touch)) return; // there is no ground left to land on
        plumes.land(player(), touch, power);
        if (power < HEARD) return;
        audio.land(stuff, power, view);
        trip().view.shake(lerp(...SHAKES, power));
      },
    },
    /** its skin shines as always, and no furrow goes on */
    forget() {
      trail.stop();
      player().uniforms.uGlow.value = 1;
    },
    /** as long as the touch lasts. @param {number} dt */
    update(dt) {
      const { flight, world } = trip();
      const { touch, near, altitude } = flight;
      const animal = player();
      step = dt;
      if (near) world.marks.shade(animal, near, altitude);
      if (near?.ice) near.ice.stir(middle.subVectors(animal.position, near.position), middle.length() - near.radius, animal.length / 2, dt);
      ice.update(dt);
      plumes.stir(animal, touch, dt);
      stirForOthers(dt);
      const { strength, stuff, rub } = touch;
      animal.uniforms.uGlow.value = 1 + GLOWS * rub * strength;
      if (strength <= 0) return trail.stop();
      trail.draw(animal, touch);
      const pace = flight.speed / (USUAL * flight.brisk);
      ice.press(touch, pace, dt);
      audio.scrape(stuff, { strength: strength * heatAt(touch), pace, size: animal.spec.view, rub });
    },
  };
}
