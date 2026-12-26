// Builds everything you can see from far away for one voyage: the sky, the sun and the worlds, the largest ones first.
import * as THREE from 'three';
import { linear, max, v3 } from '../core/math.js';
import { appear, hideAway } from '../render/appear.js';
import { forgetCubes, prepareCube } from '../render/bake.js';
import { opensFor, WISPS } from '../render/fog.js';
import { scene, shared } from '../render/stage.js';
import { SHAFTS } from '../render/water.js';
import '../render/noise.js';
import { createBody, fetchLooks, prepareWeather } from './bodies.js';
import { createMarks } from './bodies/marks.js';
import { createWaves } from './bodies/waves.js';
import { createEcho } from './echo.js';
import { createGrowth } from './growth.js';
import { createSky, prepareSky } from './sky.js';
import { createStar } from './star.js';
import { createSlicedSun, setLight } from './sun.js';
import { createSurvey } from './survey.js';
import { paintCode } from './surfaces.js';
import { createVents } from './vents.js';

const FIRST = 3; // so many worlds are painted before the first picture
const SHARP = 2; // so many of them may have a sharp surface, the closest ones
const HAZE = 0.000003; // how fast far things sink into the sky, unless the voyage says otherwise

/** @typedef {Awaited<ReturnType<typeof createWorld>>} World */

/** the worlds of a voyage, those first that stand large in the first picture */
function sortBySize({ bodies, start }) {
  const size = ({ at, radius }) => radius / max(1, at.distanceTo(start.position) - radius);
  return [...bodies].sort((a, b) => size(b) - size(a));
}

/**
 * voyage: one of data/voyages.js. It resolves when the sky and the largest worlds near the start can be seen. The others are smooth and hidden until openNext()
 * has been called for them
 * @param {any} voyage
 * @param {{ awake?: string[], onProgress?: (share: number) => void }} [options] awake: ids of the worlds that are awake already. onProgress is called while it builds
 */
export async function createWorld(voyage, { awake = [], onProgress = () => {} } = {}) {
  const { sky, sun, clouds } = voyage;
  const group = new THREE.Group();
  scene.add(group);
  setLight({ position: sun.position, light: sun.light, tint: v3(...(sky.tint ?? [1, 1, 1])), haze: sky.haze ?? HAZE });

  // the graphics card can already build what is needed first, while the photographs are on their way
  const order = sortBySize(voyage);
  const recipes = order.flatMap((spec) => (spec.kind === 'star' ? [] : [paintCode(spec.surface)]));
  forgetCubes(recipes);
  const skyReady = prepareSky();
  recipes.slice(0, FIRST).forEach((code) => prepareCube(code));
  const looks = await Promise.all(voyage.bodies.map((spec) => fetchLooks(spec)));
  onProgress(0.15);

  await skyReady;
  const deepSky = createSky(sky, group);
  const slicedSun = sun.style === 'sliced' ? createSlicedSun(sun, group) : null;
  const background = [...group.children];
  onProgress(0.3);

  const marks = createMarks();
  const waves = createWaves();
  const homes = looks.map((look, index) => {
    const { spec } = look;
    const home = new THREE.Group();
    group.add(home);
    const options = { sunAt: sun.position, parent: home, awake: spec.sleeps === false || awake.includes(spec.id), marks, waves };
    const body = spec.kind === 'star' ? createStar(spec, options) : createBody(look, options);
    body.index = index;
    hideAway(home);
    return { body, home };
  });
  const bodies = homes.map(({ body }) => body);
  const waiting = order.map((spec) => homes[voyage.bodies.indexOf(spec)]);
  const growth = createGrowth({ bodies, waves, parent: group });
  /** the next world gets its ground and is shown, and when all of them are there, what grows on them. Resolves to false when there is nothing left */
  async function openNext() {
    const next = waiting.shift();
    if (!next) return growth.openNext();
    await Promise.all([next.body.paint(), appear(next.home)]);
    return true;
  }
  let opened = 0;
  const first = [prepareWeather(), ...Array.from({ length: FIRST }, openNext)];
  await Promise.all(first.map((job) => job.then(() => onProgress(0.3 + (0.7 * ++opened) / first.length))));

  const survey = createSurvey(bodies, clouds);
  const vents = createVents({ voyage, bodies, waves, parent: group });
  const byHeight = bodies.map((body) => ({ body, height: 0 }));
  const light = { position: sun.position, radius: sun.radius, ink: sun.ink?.map(linear) };
  const up = v3();
  const inward = new THREE.Matrix3();
  const holes = Array.from({ length: SHAFTS }, () => new THREE.Vector4());
  const hole = v3();
  /** the holes in the ice of a world, seen from the eye, and their radius */
  function holesFrom(eye, { ice, own, position, radius }) {
    holes.forEach((seen, i) => {
      const { at, wide, level } = ice.holes[i];
      const { x, y, z } = own
        .outward(hole.copy(at))
        .setLength(radius + level)
        .add(position)
        .sub(eye);
      seen.set(x, y, z, wide);
    });
    return holes;
  }
  return {
    voyage,
    group,
    bodies,
    clouds,
    sun: { position: sun.position, radius: sun.radius },
    /** the sliced sun, if there is one, see phenomena/great-sun.js */
    slicedSun,
    start: { position: v3().copy(voyage.start.position), lookAt: v3().copy(voyage.start.lookAt) },
    sky: deepSky,
    /** everything behind the worlds: the sky, the stars, the sun */
    first: background,
    openNext,
    /** builds the shaders of what you do not see before you touch a ground or come to a geyser */
    prepare: () => Promise.all([marks.prepare(), vents.prepare()]),
    ...survey,
    /**
     * Right before a picture is taken from the place `eye`: what it swims in there, for render/post.js. { water } in a sea, { mist } in the clouds of a giant and
     * right above them, and nothing in the open
     */
    dive(eye) {
      const body = survey.nearest(eye);
      const { medium, position, radius, deep } = body;
      const height = -survey.sunk(eye, body); // above the surface
      const fog = medium?.clouds; // it is a giant
      const opens = fog ? opensFor(shared.uSize.value) * fog.grown : 0;
      for (const one of bodies) one.dive?.(one === body && height < opens);
      if (!medium || height > (fog ? WISPS : 0)) return null;
      up.subVectors(eye, position).normalize();
      if (!fog) return { water: { medium, deep: -height, up, middle: position, sun: light, holes: body.ice && holesFrom(eye, body) } };
      const { uniforms, own, air } = body;
      const turn = inward.setFromMatrix4(own.group.matrixWorld).transpose();
      const tones = uniforms.uSharp.value;
      return { mist: { clouds: fog, height, opens, deep, radius, up, middle: position, turn, tones, air, sun: light.position } };
    },
    /** what stays on the ground where somebody has touched it */
    marks,
    /** songs that run over the ground */
    waves,
    /** what grows on it */
    growth,
    /** somebody sings over a world: its ground lights up, and what grows there answers. See echo.js */
    echo: createEcho({ survey, waves, growth }),
    /** geysers, volcanoes and whirls of dust */
    vents,
    /** @param {number} dt @param {import('three').Vector3} eye @param {import('./growth.js').Swimmer} [swimmer] */
    update(dt, eye, swimmer) {
      marks.update(dt, eye);
      waves.update(dt);
      for (const entry of byHeight) entry.height = (eye.distanceTo(entry.body.position) - entry.body.radius) / entry.body.radius;
      byHeight.sort((a, b) => a.height - b.height);
      for (let i = 0; i < byHeight.length; i++) {
        const { body, height } = byHeight[i];
        body.stream(height, i < SHARP);
        body.update(dt, eye, shared.uT.value);
      }
      vents.update(dt, eye, swimmer);
      growth.update(dt, eye, swimmer, vents.list);
    },
    /** paints what is near p with all its detail at once. For tests and pictures */
    async sharpen(p, faces) {
      await survey.nearest(p).finish(faces);
      growth.finish(p);
    },
    dispose() {
      for (const body of bodies) body.dispose();
      marks.dispose();
      growth.dispose();
      vents.dispose();
      slicedSun?.dispose();
      deepSky.dispose();
      scene.remove(group);
    },
  };
}
