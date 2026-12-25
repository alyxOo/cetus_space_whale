// What grows on worlds and on the floor of their seas: it bends when somebody swims past, and lights up when a song runs over it. This file finds the world that
// is close enough and puts together what stands in growth/.
import { Group, Quaternion } from 'three';
import { now } from '../core/clock.js';
import { max, v3 } from '../core/math.js';
import { appear, hideAway } from '../render/appear.js';
import { byTier, camera, shared } from '../render/stage.js';
import { createBeds, NUMBERS, PLACES } from './growth/beds.js';
import { kindsOf, whatGrows } from './growth/kinds.js';
import { createPicture } from './growth/picture.js';
import { createRoots } from './growth/roots.js';
import { createSight } from './growth/sight.js';

const NEAR = 700; // units above the highest peak. Farther away from every world nothing is drawn
const SOWS = 12; // beds in one frame

/**
 * Where the animal is that you are, for whatever bends before it
 * @typedef {{ position: import('three').Vector3, velocity: import('three').Vector3, size: number }} Swimmer size: 1 is a humpback
 */

/**
 * bodies: the worlds, see bodies/record.js. waves: the songs that run over them, see bodies/waves.js. parent: the group of the voyage
 * @param {{ bodies: any[], waves: ReturnType<typeof import('./bodies/waves.js').createWaves>, parent: import('three').Group }} world
 */
export function createGrowth({ bodies, waves, parent }) {
  const most = byTier(384, 640, 1024);
  const ground = new Group(); // it lies and turns as the world does that is close
  parent.add(ground);
  const beds = createBeds(most);
  const roots = createRoots(beds, most, waves);
  const picture = createPicture({ roots, parent: ground, most: most * PLACES });
  const sight = createSight({ beds, picture, camera, fineness: byTier(0.7, 1, 1.4) });
  const waiting = kindsOf(bodies); // kinds that have no shape yet
  let isReady = false;
  /** @type {import('./bodies/record.js').Body | null} */
  let body = null;
  /** @type {import('./growth/kinds.js').Crop[]} */
  let crops = [];
  const back = new Quaternion();
  const here = v3();
  const sun = v3();
  const animal = { at: v3(), way: v3(), size: 1 };

  function settle(next) {
    body = next;
    crops = next ? whatGrows(next) : [];
    beds.settle(body, crops);
    picture.settle(body, crops);
    if (body) roots.settle(body, crops);
  }
  /** the world whose ground is close, if anything grows there and all of its plants are ready */
  function findBody(eye) {
    const isClose = ({ position, radius, highest }) => eye.distanceTo(position) - radius < highest + NEAR;
    return bodies.find((one) => isClose(one) && whatGrows(one).length && whatGrows(one).every(({ kind }) => picture.has(kind))) ?? null;
  }
  /** where everything is, seen from the middle of the world and in its space */
  function look(eye, swimmer) {
    ground.position.copy(body.group.position);
    ground.quaternion.copy(body.group.quaternion);
    ground.updateMatrixWorld();
    back.copy(ground.quaternion).invert();
    here.subVectors(eye, body.position).applyQuaternion(back);
    sun.subVectors(shared.uSunP.value, body.position).normalize().applyQuaternion(back);
    if (!swimmer) return;
    animal.at.subVectors(swimmer.position, body.position).applyQuaternion(back);
    animal.way.copy(swimmer.velocity).applyQuaternion(back);
    animal.way.divideScalar(max(1, animal.way.length()));
    animal.size = swimmer.size;
  }

  return {
    /** Builds the shapes of one more kind and lets them get ready behind the title. Resolves to false when there is none left */
    async openNext() {
      await roots.ready;
      isReady = true;
      const kind = waiting.shift();
      if (!kind) return false;
      picture.takeFrom(body ?? bodies.find((one) => whatGrows(one).length));
      const shapes = picture.build(kind);
      hideAway(shapes);
      await appear(shapes);
      return true;
    },
    /** @param {number} dt @param {import('three').Vector3} eye @param {Swimmer} [swimmer] */
    update(dt, eye, swimmer) {
      if (!isReady) return;
      const next = findBody(eye);
      if (next !== body) settle(next);
      if (!body) return;
      look(eye, swimmer);
      beds.tend(here, now(), SOWS);
      roots.update(dt, { group: ground, here, sun, animal: swimmer ? animal : null });
      sight.choose({ body, crops, here });
    },
    /** everything around the eye has grown already, for tests and pictures */
    finish(eye) {
      settle(findBody(eye));
      if (!body) return;
      look(eye);
      beds.finish(here);
    },
    /** the plant of a crop that is closest to a place, { root, size }, or null. For tests and pictures */
    closest(p, crop) {
      let best = null;
      let least = Infinity;
      const root = v3();
      for (const { first, count, crop: own } of body ? beds.list : [])
        for (let i = first; i < first + count && own === crop; i++) {
          const [x, y, z, size] = beds.plants.subarray(i * NUMBERS);
          root.set(x, y, z).applyQuaternion(ground.quaternion).multiplyScalar(body.radius).add(body.position);
          const height = body.exactGround(root);
          root.addScaledVector(root.clone().sub(body.position).normalize(), height);
          if (root.distanceTo(p) < least) [least, best] = [root.distanceTo(p), { root: root.clone(), size }];
        }
      return best;
    },
    dispose() {
      settle(null);
      roots.dispose();
      picture.dispose();
      parent.remove(ground);
    },
  };
}
