// Builds everything you can see from far away for one voyage, and answers where the ground, the clouds and the free space are.
import * as THREE from 'three';
import { max, min, v3 } from '../core/math.js';
import { compile, compileCubes } from '../render/bake.js';
import { scene, camera, shared } from '../render/stage.js';
import '../render/noise.js';
import { createBody } from './bodies.js';
import { gasAt } from './gas.js';
import { createSky } from './sky.js';
import { paintCode } from './surfaces.js';
import { createSlicedSun, createStar, setLight } from './sun.js';

const scratch = v3();
const breathe = () => new Promise((done) => setTimeout(done, 0));

/**
 * voyage: one of data/voyages.js. awake: ids of the worlds that are awake already. onProgress(0..1) is called while it builds.
 */
export async function createWorld(voyage, { awake = [], onProgress = () => {} } = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const { sky, sun } = voyage;
  setLight({ position: sun.position, light: sun.light, tint: v3(...(sky.tint ?? [1, 1, 1])), haze: sky.haze ?? 0.0000105 });
  const deepSky = createSky(sky, group);
  onProgress(0.05);
  await breathe();
  const slicedSun = sun.style === 'sliced' ? createSlicedSun(sun, group) : null;

  // the ground of every world is painted by a shader of its own
  const recipes = new Set(voyage.bodies.filter((b) => b.kind !== 'star').map((b) => b.surface));
  const forget = await compileCubes([...recipes].map(paintCode));
  onProgress(0.2);
  const awakeIds = new Set(awake);
  const bodies = [];
  for (const [i, spec] of voyage.bodies.entries()) {
    const options = { sunAt: sun.position, parent: group, awake: spec.sleeps === false || awakeIds.has(spec.id) };
    const body = spec.kind === 'star' ? createStar(spec, options) : await createBody(spec, options);
    body.index = i;
    bodies.push(body);
    onProgress(0.2 + (0.5 * (i + 1)) / voyage.bodies.length);
    await breathe();
  }
  forget();
  await compile(group, camera);
  onProgress(1);

  const { clouds } = voyage;
  /** units between p and the ground of a world */
  const altitude = (p, body) =>
    p.distanceTo(body.position) - body.radius - (p.distanceTo(body.position) < body.radius * 1.5 ? body.ground(p) : 0);
  /** the world whose ground is closest */
  const nearest = (p) => {
    let best = bodies[0];
    let low = Infinity;
    for (const body of bodies) {
      const h = p.distanceTo(body.position) - body.radius;
      if (h < low) [low, best] = [h, body];
    }
    return best;
  };
  const world = {
    voyage,
    group,
    bodies,
    clouds,
    sun: { position: sun.position, radius: sun.radius },
    start: { position: v3().copy(voyage.start.position), lookAt: v3().copy(voyage.start.lookAt) },
    sky: deepSky,
    altitude,
    nearest,
    /** free space around p. It shrinks toward worlds, rings and clouds, so that you slow down where there is something to see */
    room(p) {
      let room = 60000;
      for (const body of bodies) {
        const d = p.distanceTo(body.position);
        room = min(room, d < body.radius * 1.5 ? altitude(p, body) : d - body.radius);
        if (body.ring && d < body.ring.outer * 1.6) {
          const high = Math.abs(scratch.copy(p).sub(body.position).dot(body.ring.axis));
          room = min(room, max(high, d - body.ring.outer, body.ring.inner - d) + 260);
        }
      }
      for (const cloud of clouds) room = min(room, 400 + max(0, p.distanceTo(cloud.position) - cloud.radius * 0.55));
      return max(room, 0);
    },
    gasAt: (p) => gasAt(clouds, p),
    update(dt, eye) {
      const time = shared.uT.value;
      // the two closest worlds may have a sharp surface
      const near = bodies
        .map((body) => ({ body, h: (eye.distanceTo(body.position) - body.radius) / body.radius }))
        .sort((a, b) => a.h - b.h);
      near.forEach(({ body, h }, i) => {
        body.stream(h, i < 2);
        body.update(dt, eye, time);
      });
    },
    /** paints what is near p with all its detail at once. For tests and pictures */
    async sharpen(p, faces) {
      await nearest(p).finish(faces);
    },
    dispose() {
      for (const body of bodies) body.dispose();
      slicedSun?.dispose();
      deepSky.dispose();
      scene.remove(group);
    },
  };
  return world;
}
