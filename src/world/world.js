// Builds everything you can see from far away for one voyage, and answers where the ground, the clouds and the free space are.
import * as THREE from 'three';
import { max, min, v3 } from '../core/math.js';
import { SPREAD } from '../data/scale.js';
import { appear, hideAway } from '../render/appear.js';
import { forgetCubes, prepareCube } from '../render/bake.js';
import { gasAt } from '../render/gas.js';
import { scene, shared } from '../render/stage.js';
import '../render/noise.js';
import { createBody, fetchLooks, prepareWeather } from './bodies.js';
import { createSky, prepareSky } from './sky.js';
import { paintCode } from './surfaces.js';
import { createSlicedSun, createStar, setLight } from './sun.js';

const FIRST = 3; // this many worlds are painted before the first picture
const scratch = v3();

/**
 * voyage: one of data/voyages.js. awake: ids of the worlds that are awake already. onProgress(0..1) is called while it builds.
 * It resolves when the sky and the largest worlds near the start can be seen. The others are smooth and hidden until openNext() has been called for them
 */
export async function createWorld(voyage, { awake = [], onProgress = () => {} } = {}) {
  const group = new THREE.Group();
  scene.add(group);
  const { sky, sun } = voyage;
  setLight({ position: sun.position, light: sun.light, tint: v3(...(sky.tint ?? [1, 1, 1])), haze: sky.haze ?? 0.000003 });

  // how large a world stands in the first picture
  const start = v3().copy(voyage.start.position);
  const large = (spec) => spec.radius / max(1, scratch.copy(spec.at).distanceTo(start) - spec.radius);
  const order = voyage.bodies.map((_, i) => i).sort((i, k) => large(voyage.bodies[k]) - large(voyage.bodies[i]));
  // the graphics card can already build what is needed first, while the photographs are on their way
  const codes = order.map((i) => voyage.bodies[i]).flatMap((spec) => (spec.kind === 'star' ? [] : [paintCode(spec.surface)]));
  forgetCubes(codes);
  const skyReady = prepareSky();
  codes.slice(0, FIRST).forEach(prepareCube);
  const looks = await Promise.all(voyage.bodies.map((spec) => (spec.kind === 'star' ? { spec } : fetchLooks(spec))));
  onProgress(0.15);

  await skyReady;
  const deepSky = createSky(sky, group);
  const slicedSun = sun.style === 'sliced' ? createSlicedSun(sun, group) : null;
  const background = [];
  group.traverse((o) => o.material && background.push(o));
  onProgress(0.3);
  const awakeIds = new Set(awake);
  const waiting = [];
  const bodies = looks.map((look, index) => {
    const { spec } = look;
    const home = new THREE.Group();
    group.add(home);
    const options = { sunAt: sun.position, parent: home, awake: spec.sleeps === false || awakeIds.has(spec.id) };
    const body = spec.kind === 'star' ? createStar(spec, options) : createBody(look, options);
    body.index = index;
    hideAway(home);
    waiting.push({ body, home });
    return body;
  });
  waiting.sort((a, b) => order.indexOf(a.body.index) - order.indexOf(b.body.index));
  /** the next world gets its ground and is shown. Resolves to false when there is none left */
  async function openNext() {
    const next = waiting.shift();
    if (!next) return false;
    await Promise.all([next.body.paint?.(), appear(next.home)]);
    return true;
  }
  let opened = 0;
  const first = [prepareWeather(), ...Array.from({ length: FIRST }, openNext)];
  await Promise.all(first.map((job) => job.then(() => onProgress(0.3 + (0.7 * ++opened) / first.length))));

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
    /** everything behind the worlds: the sky, the stars, the sun */
    first: background,
    openNext,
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
      for (const cloud of clouds) room = min(room, 650 * SPREAD + max(0, p.distanceTo(cloud.position) - cloud.radius * 0.55));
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
