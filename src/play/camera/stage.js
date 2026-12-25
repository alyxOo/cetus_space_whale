// The two views that nobody steers: the animal before the sun on the title, and the farewell at the end of a voyage.
import { now } from '../../core/clock.js';
import { atan2, cos, max, PI, sin, tan, UP, v3 } from '../../core/math.js';
import { prefs } from '../../core/store.js';
import { SPREAD } from '../../data/scale.js';

const ROUND = 0.12; // radians a second, how fast it turns round the animal at the end

/** @param {import('./rig.js').Rig} rig */
export function createStage(rig) {
  const { world, flight, camera, screen } = rig;
  const a = v3();
  const b = v3();
  const sun = v3();
  const side = v3();
  let from = 0; // where on the last round it would have been in the beginning, in radians

  /** the whole constellation of the whale from above, beside the page or above it */
  function showConstellation() {
    const aspect = screen.width / screen.height;
    const isBeside = screen.height < 480 && screen.width > 560;
    const height = isBeside ? max(66800 / 0.86, 95900 / aspect / 0.44) * SPREAD : max(66800 / 0.55, 95900 / aspect / 0.95) * SPREAD;
    const x = 3400 * SPREAD + (isBeside ? height * aspect * 0.265 : 0);
    const z = 3700 * SPREAD + (isBeside ? 0 : height * 0.185);
    camera.up.set(0, 0, -1);
    camera.position.set(x, (height * 0.5) / tan((27 * PI) / 180), z + 1);
    camera.lookAt(x, 0, z);
    camera.fov = 54;
  }
  function turnRound() {
    const { size } = rig;
    const t = now() * ROUND;
    const angle = from + t;
    camera.position.copy(flight.animal.position).add(a.set(cos(angle) * 40 * size, (9 + sin(t * 0.7) * 5) * size, sin(angle) * 40 * size));
    rig.outside(camera.position);
    camera.up.copy(flight.up);
    camera.lookAt(flight.animal.position);
    camera.fov = rig.lens;
  }
  return {
    /** the camera sways beside the animal, unless you want it calm */
    title() {
      const t = prefs.calm ? 0 : now();
      const { size } = rig;
      const { tall } = screen;
      sun.subVectors(world.sun.position, flight.animal.position).setY(0).normalize();
      side.crossVectors(sun, UP);
      const sway = 0.1 + sin(t * 0.13) * 0.12;
      const back = (tall ? 39 : 24) * size;
      a.copy(flight.animal.position)
        .addScaledVector(sun, -back * cos(sway))
        .addScaledVector(side, back * sin(sway) + (tall ? 0 : 0.5 * size));
      a.y -= ((tall ? 1.6 : 3.1) + sin(t * 0.17) * 0.7) * size;
      b.copy(a)
        .addScaledVector(sun, 40)
        .addScaledVector(side, tall ? -40 * sin(sway) * 0.94 : 1);
      b.y += tall ? 2.6 : 6.2;
      camera.position.copy(a);
      camera.up.copy(UP);
      camera.lookAt(b);
      camera.fov = tall ? 62 : 50;
    },
    /** the farewell begins. The round starts on the side where the camera is, or it would have to swim through the animal */
    beginFinale() {
      a.subVectors(camera.position, flight.animal.position);
      from = atan2(a.z, a.x) - now() * ROUND;
    },
    finale: () => (world.voyage.id === 'cetus' ? showConstellation() : turnRound()),
  };
}
