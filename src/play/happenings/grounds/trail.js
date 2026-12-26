// The trail of an animal on a ground: a furrow under its belly, thin lines where its fins drag, embers below ash, foam on water, and heat that wells up on a star.
import { min, v3 } from '../../../core/math.js';
import { chance } from '../../../core/random.js';
import { isBelowIce } from './plumes.js';

/** what a ground keeps: the kind of mark, how deep it is for whoever lies on it with its whole weight, and whether something glows in it */
const KEEPS = {
  sand: { kind: 'furrow', deep: 0.95 },
  snow: { kind: 'furrow', deep: 1 },
  dust: { kind: 'furrow', deep: 0.8 },
  ash: { kind: 'furrow', deep: 0.85, glows: 0.8 },
  salt: { kind: 'furrow', deep: 0.5 },
  earth: { kind: 'furrow', deep: 0.7 },
  leaves: { kind: 'furrow', deep: 0.75 },
  metal: { kind: 'scratch', deep: 0.9 },
  ice: { kind: 'scratch', deep: 1 },
  crystal: { kind: 'scratch', deep: 0.9 },
  water: { kind: 'foam', deep: 0.7 },
  fire: { kind: 'wake', deep: 1 },
};
const LEAST = 0.12; // a lighter touch leaves nothing behind
const FIN = { near: 0.4, wide: 0.13, deep: 0.55 }; // units for a humpback above the ground, and it still drags. How wide and deep its line is compared with the belly
const LOST = 9; // widths. Whoever is so much farther on has jumped, and the trail begins anew

/** a line that grows while something is drawn over the ground */
function createLine() {
  const last = v3();
  const along = v3();
  let isDrawn = false;
  return {
    /** the line ends here for now. look: see marks.add() in world/bodies/marks.js */
    draw(marks, body, place, { kind, wide, strength }) {
      if (!isDrawn) last.copy(place);
      isDrawn = true;
      const far = along.subVectors(place, last).length();
      if (far < wide * 0.6) return;
      if (far < wide * LOST) marks.add(body, place, { kind, wide, strength, along });
      last.copy(place);
    },
    stop: () => (isDrawn = false),
  };
}

/** world(): the one that is loaded. onDrag(place): a fin drags over the ground there */
export function createTrail({ world, onDrag }) {
  const belly = createLine();
  const heat = createLine();
  const fins = [createLine(), createLine()];
  const place = v3();

  function stop() {
    for (const line of [belly, heat, ...fins]) line.stop();
  }
  function dragFins(animal, body, { up }, look) {
    const { marks, exactRoom } = world();
    fins.forEach((line, i) => {
      const height = exactRoom(animal.tips[i], body);
      if (height > FIN.near * animal.spec.view) return line.stop();
      line.draw(marks, body, place.copy(animal.tips[i]).addScaledVector(up, -height), look);
      onDrag(place);
    });
  }
  return {
    /** Once per frame, as long as the touch lasts. touch: see play/flight.js. The ice keeps marks only on its upper side */
    draw(animal, touch) {
      const { strength, body, stuff, rub } = touch;
      const keeps = KEEPS[stuff];
      if (!keeps || strength < LEAST || isBelowIce(touch)) return stop();
      const { marks } = world();
      const { kind, deep, glows } = keeps;
      const wide = animal.girth * (0.86 + 0.24 * rub);
      belly.draw(marks, body, touch.place, { kind, wide, strength: min(1, deep * (0.45 + 0.55 * strength) * (1 + 0.15 * rub)) });
      if (glows)
        heat.draw(marks, body, touch.place, { kind: 'ember', wide: wide * 0.95, strength: glows * strength * chance.span(0.55, 1) });
      if (kind !== 'foam') dragFins(animal, body, touch, { kind, wide: animal.girth * FIN.wide, strength: deep * FIN.deep });
    },
    stop,
  };
}
