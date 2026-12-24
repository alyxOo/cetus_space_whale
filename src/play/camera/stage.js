// The two views that nobody steers: the animal before the sun on the title, and the farewell at the end of a voyage.
import { now } from '../../core/clock.js';
import { cos, max, PI, sin, tan, UP, v3 } from '../../core/math.js';
import { SPREAD } from '../../data/scale.js';
import { view as screen } from '../../render/quality.js';
import { camera } from '../../render/stage.js';

/** @param {import('./rig.js').Rig} rig */
export function createStage(rig) {
  const { world, flight } = rig;
  const a = v3();
  const b = v3();
  const sun = v3();
  const side = v3();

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
    const t = now() * 0.12;
    camera.position.copy(flight.animal.position).add(a.set(cos(t) * 40 * size, (9 + sin(t * 0.7) * 5) * size, sin(t) * 40 * size));
    rig.outside(camera.position);
    camera.up.copy(flight.up);
    camera.lookAt(flight.animal.position);
    camera.fov = rig.lens;
  }
  return {
    /** the camera sways beside the animal */
    title() {
      const t = now();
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
    finale: () => (world.voyage.id === 'cetus' ? showConstellation() : turnRound()),
  };
}
