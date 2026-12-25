// What comes and goes: rings of sound, sparks, mist, bubbles, ribbons behind the fins, whatever flies up from a ground, and dust that shows how fast you are.
// Everything is kept in fixed pools, so nothing is created while you play. Each kind stands in a file of its own in effects/.
import { createBreath } from './effects/breath.js';
import { createBubbles } from './effects/bubbles.js';
import { createDust } from './effects/dust.js';
import { createGrains } from './effects/grains.js';
import { createRings } from './effects/rings.js';
import { createSonar } from './effects/sonar.js';
import { createSparks } from './effects/sparks.js';
import { createTrails } from './effects/trails.js';

export function createEffects() {
  const rings = createRings();
  const sparks = createSparks();
  const breath = createBreath();
  const bubbles = createBubbles();
  const grains = createGrains();
  const sonar = createSonar();
  const dust = createDust();
  const lights = [rings, sparks, breath, bubbles, grains, sonar, dust];
  const ribbons = [];

  return {
    /** everything there is to draw */
    get meshes() {
      return [...lights, ...ribbons].map(({ mesh }) => mesh);
    },
    ring: rings.add,
    sparks: sparks.burst,
    bubbles: bubbles.add,
    grains: grains.burst,
    sonar: sonar.send,
    blow: breath.blow,
    trails(count) {
      const trails = createTrails(count);
      ribbons.push(trails);
      return trails;
    },
    /**
     * @param {number} dt
     * @param {{ eye?: import('three').Vector3, velocity?: import('three').Vector3 }} [view]  where the camera is, and how fast it moves in units a second
     */
    update(dt, { velocity } = {}) {
      rings.update(dt);
      sonar.update(dt);
      if (!velocity) return;
      dust.velocity.copy(velocity);
      grains.glide.copy(velocity);
    },
    dispose() {
      ribbons.forEach((trails) => trails.dispose());
      for (const { mesh } of lights) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
