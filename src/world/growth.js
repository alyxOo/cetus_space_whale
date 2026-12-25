// What grows on worlds and on the floor of their seas: it bends when somebody swims past, and lights up when a song runs over it. This file finds the world that
// is close enough and puts together what stands in growth/.
import { Group, Quaternion } from 'three';
import { now } from '../core/clock.js';
import { ceil, max, smoothstep, v3 } from '../core/math.js';
import { appear, hideAway } from '../render/appear.js';
import { byTier, camera, shared } from '../render/stage.js';
import { answersTo } from './growth/answers.js';
import { createBeds, PLACES, surfaceOf } from './growth/beds.js';
import { kindsOf, whatGrows } from './growth/grounds.js';
import { createGap } from './growth/gap.js';
import { createPicture } from './growth/picture.js';
import { createRoots } from './growth/roots.js';
import { createShade } from './growth/shade.js';
import { createSight } from './growth/sight.js';
import { createSpores } from './growth/spores.js';

const NEAR = 700; // units above the highest peak. Farther away from every world nothing is drawn
const SOWS = 720; // beds in a second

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
  const shade = createShade({ beds, most: 2 * most * PLACES, roots });
  const gap = createGap();
  const picture = createPicture({ roots, gap, parent: ground, most: most * PLACES });
  const spores = createSpores(parent);
  const sight = createSight({ beds, picture, camera, fineness: byTier(0.65, 0.88, 1.35) });
  const waiting = kindsOf(bodies); // kinds that have no shape yet
  const masks = new Map(); // of the worlds where something looks for a certain place on the ground, see readMask() in bodies/record.js
  let isReady = false;
  /** @type {import('./bodies/record.js').Body | null} */
  let body = null;
  /** @type {import('./growth/grounds.js').Crop[]} */
  let crops = [];
  /** by crop: the surface of a sea lies between the eye and them @type {boolean[]} */
  let hidden = [];
  let night = 0; // 1: it is dark where the eye is. Under a shell of ice it always is
  const back = new Quaternion();
  const here = v3();
  const up = v3();
  const sun = v3();
  const animal = { at: v3(), way: v3(), velocity: v3(), size: 1 };

  function settle(next) {
    body = next;
    crops = next ? whatGrows(next) : [];
    hidden = crops.map(() => false);
    beds.settle(body, crops, masks.get(body));
    for (const part of [shade, picture]) part.settle(body, crops);
    if (body) roots.settle(body, crops);
  }
  /** the world whose ground is close, if anything grows there and all of its plants are ready */
  function findBody(eye) {
    const isClose = ({ position, radius, highest }) => eye.distanceTo(position) - radius < highest + NEAR;
    return bodies.find((one) => isClose(one) && whatGrows(one).length && whatGrows(one).every(({ kind }) => picture.has(kind))) ?? null;
  }
  /** where everything is, seen from the middle of the world and in its space */
  function look(eye, swimmer) {
    ground.position.copy(body.own.group.position);
    ground.quaternion.copy(body.own.group.quaternion);
    ground.updateMatrixWorld();
    back.copy(ground.quaternion).invert();
    here.subVectors(eye, body.position).applyQuaternion(back);
    sun.subVectors(shared.uSunP.value, body.position).normalize().applyQuaternion(back);
    const isUnder = here.length() - body.radius < surfaceOf(body, up.copy(here).normalize());
    night = isUnder && body.ice ? 1 : 1 - smoothstep(-0.12, 0.16, up.dot(sun));
    crops.forEach(({ kind }, i) => (hidden[i] = isUnder === !kind.wet));
    if (!swimmer) return;
    animal.at.subVectors(swimmer.position, body.position).applyQuaternion(back);
    animal.velocity.copy(swimmer.velocity).applyQuaternion(back);
    animal.way.copy(animal.velocity).divideScalar(max(1, animal.velocity.length()));
    animal.size = swimmer.size;
  }

  return {
    /** Reads one more mask, or builds the shapes of one more kind and lets them get ready behind the title. Resolves to false when there is nothing left */
    async openNext() {
      await Promise.all([roots.ready, shade.ready]);
      isReady = true;
      const unread = bodies.find((one) => !masks.has(one) && whatGrows(one).some(({ mask }) => mask));
      if (unread) {
        masks.set(unread, await unread.own.readMask());
        return true;
      }
      const kind = waiting.shift();
      if (!kind) return false;
      picture.takeFrom(body ?? bodies.find((one) => whatGrows(one).length));
      const shapes = await picture.build(kind);
      hideAway(shapes);
      await appear(shapes);
      return true;
    },
    /**
     * vents: the geysers of the world that is close, see vents.js. Nothing grows in their mouths
     * @param {number} dt @param {import('three').Vector3} eye @param {Swimmer} [swimmer] @param {import('./vents/vent.js').Vent[]} [vents]
     */
    update(dt, eye, swimmer, vents = []) {
      if (!isReady) return;
      const next = findBody(eye);
      if (next !== body) settle(next);
      if (!body) return void (spores.mesh.visible = false);
      look(eye, swimmer);
      gap.update(dt, eye, swimmer);
      beds.tend(here, now(), ceil(dt * SOWS));
      roots.update(dt, { group: ground, here, sun, animal: swimmer ? animal : null, vents });
      shade.draw(here, hidden);
      sight.choose({ body, crops, hidden, here });
      spores.update(dt, { body, crops, hidden, beds, here, night, animal: swimmer ? animal : null, waves });
    },
    /** which plants are heard when a song runs over the ground, see growth/answers.js @param {import('three').Vector3} from */
    answers: (from, ring) => (body ? answersTo({ beds, body, crops, hidden }, from, ring) : []),
    /** everything around the eye has grown already, for tests and pictures */
    finish(eye) {
      settle(findBody(eye));
      if (!body) return;
      look(eye);
      beds.finish(here);
    },
    /** for tests and pictures: what stands where */
    beds,
    roots,
    dispose() {
      settle(null);
      for (const part of [roots, shade, picture, spores]) part.dispose();
      parent.remove(ground);
    },
  };
}
