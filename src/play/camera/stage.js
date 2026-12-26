// The views that nobody steers: the animal before the sun on the title, and the sky from far above, for the story before a voyage and the farewell after it.
import { Quaternion } from 'three';
import { now } from '../../core/clock.js';
import { atan2, cos, lerp, max, PI, sin, smoothstep, tan, UP, v3 } from '../../core/math.js';
import { prefs } from '../../core/store.js';
import { SPREAD } from '../../data/scale.js';

const ROUND = 0.12; // radians a second, how fast it turns round the animal at the end
/** Where a world lies between the animal and the stars above the camera swings round it first. wide: radii from its middle that a straight way has to stay away,
 * seconds: until it is on the other side, high: radii more than usual half way */
const BOW = { wide: 1.2, seconds: 2.6, high: 0.5 };
const ROOMY = 640; // pixels. On screens that are lower than this the words of the end reach up into the picture
const ASIDE = { wide: 5.2, tall: 9, beside: 15 }; // units at a distance of 40, by which it looks lower or farther to the right than on the title

/** @param {import('./rig.js').Rig} rig */
export function createStage(rig) {
  const { world, flight, camera, screen } = rig;
  const a = v3();
  const b = v3();
  const sun = v3();
  const side = v3();
  let from = 0; // where on the last round it would have been in the beginning, in radians
  let around; // the world that lies in the way, or null. Undefined: nobody has looked yet
  const turn = new Quaternion();
  const half = new Quaternion();

  /** on such a screen the words stand to the right of the picture, on all others below it. The styles in sizes.css have the same limits */
  const isLow = () => screen.height < 480 && screen.width > 560;
  /** The whole constellation of the whale from above, beside the words or above them. isTold: these are few, but at the end there are many */
  function showConstellation(isTold) {
    const aspect = screen.width / screen.height;
    const share = isTold || screen.height > ROOMY ? 0.55 : 0.42; // of the height that she may have
    const height = (isLow() ? max(66800 / 0.86, 95900 / aspect / 0.44) : max(66800 / share, 95900 / aspect / 0.95)) * SPREAD;
    const x = 3400 * SPREAD + (isLow() ? height * aspect * 0.265 : 0);
    const z = 3700 * SPREAD + (isLow() ? 0 : height * (0.46 - share / 2));
    camera.up.set(0, 0, -1);
    camera.position.set(x, (height * 0.5) / tan((27 * PI) / 180), z + 1);
    camera.lookAt(x, 0, z);
    camera.fov = 54;
  }
  /** the world where the animal is, if whoever goes straight from p to q would get into it */
  function findBetween(p, q) {
    const body = world.nearest(p);
    a.subVectors(p, body.position);
    b.subVectors(q, p).normalize();
    const along = -a.dot(b);
    return along > 0 && a.addScaledVector(b, along).length() < body.radius * BOW.wide ? body : null;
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
    /** the camera sways beside the animal, unless you want it calm. isTold: a story stands below the picture, or beside it, and so the animal moves aside */
    title(isTold = false) {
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
      if (isTold && isLow()) b.addScaledVector(side, ASIDE.beside);
      else if (isTold) b.y -= tall ? ASIDE.tall : ASIDE.wide;
      camera.position.copy(a);
      camera.up.copy(UP);
      camera.lookAt(b);
      camera.fov = tall ? 62 : 50;
    },
    /** the farewell begins. The round starts on the side where the camera is, or it would have to swim through the animal */
    beginFinale() {
      a.subVectors(camera.position, flight.animal.position);
      from = atan2(a.z, a.x) - now() * ROUND;
      around = undefined;
    },
    /** the view of the farewell. isTold: it is not the end yet, the story is told there */
    finale: (isTold = false) => (world.voyage.id === 'cetus' ? showConstellation(isTold) : turnRound()),
    /**
     * The camera has the place of the farewell and gets the one on its way there. start: where it would still be beside the animal, share: of the way, seconds:
     * since it began
     */
    leave(start, share, seconds) {
      const { position } = camera;
      if (world.voyage.id !== 'cetus') return void rig.outside(position.lerpVectors(start, position, share));
      if (around === undefined) around = findBetween(start, position);
      if (!around) return void position.lerpVectors(start, position, share);
      const { position: middle, radius } = around;
      a.subVectors(start, middle);
      b.subVectors(position, middle);
      const swung = smoothstep(0, BOW.seconds, seconds);
      const far = lerp(a.length(), b.length(), share) + radius * BOW.high * sin(PI * swung);
      turn.setFromUnitVectors(a.normalize(), b.normalize());
      position
        .copy(a.applyQuaternion(half.identity().slerp(turn, swung)))
        .multiplyScalar(far)
        .add(middle);
    },
  };
}
