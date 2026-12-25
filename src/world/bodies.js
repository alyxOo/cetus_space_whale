// Planets and moons: puts ground, air, clouds and rings together and moves them. The parts stand in bodies/, stars in star.js.
import * as THREE from 'three';
import { linear, v3 } from '../core/math.js';
import { add } from '../render/material.js';
import { byTier, shared } from '../render/stage.js';
import { airSteps, createAir } from './bodies/air.js';
import { createClouds } from './bodies/clouds.js';
import { createDome } from './bodies/dome.js';
import { createGroundMaterial } from './bodies/ground.js';
import { createIce } from './bodies/ice.js';
import { createPhotographs } from './bodies/photographs.js';
import { createRecord } from './bodies/record.js';
import { createRelief } from './bodies/relief.js';
import { createSpin } from './bodies/spin.js';
import { createWaking } from './bodies/waking.js';
import { createRings, ringUniforms } from './rings.js';
import { paintCode, SURFACES } from './surfaces.js';

export { fetchLooks } from './bodies/photographs.js';
export { globe } from './bodies/spin.js';
export { prepareWeather } from './bodies/weather.js';

// under a shell of ice, as shares of the depth: how far below the radius the water stands, and the underside of the ice
const WATERLINE = 0.03;
const UNDERSIDE = 0.2;
const BOTTOMLESS = -2; // times their depth. So far below there would be a floor in the clouds of a giant, but they carry everybody up long before

/** the same recipe paints another world with every number */
const seedOf = (n) => v3((n * 17) % 89, (n * 31) % 97, (n * 47) % 101);

/** on the ground the light of the sun is less red than in space, otherwise every world would be pink */
const groundLight = () =>
  shared.uSunlight.value
    .clone()
    .lerp(v3(2.35, 2.0, 1.85), 0.62)
    .multiplyScalar(0.74);

/** what there is to draw, for the shaders */
const definesFor = (recipe, { clouds, air, ring, shell }) => ({
  CLOUDS: clouds,
  AIR_STEPS: airSteps(),
  SHADOW_STEPS: byTier(0, 5, 6),
  ...(!recipe.gas && { SOLID_GROUND: 1 }),
  ...(recipe.sea && { SEA: 1 }),
  ...(shell && { SHELL: 1 }),
  ...(air && { AIR: 1 }),
  ...(ring && { RINGS: 1 }),
});

/**
 * Builds a world from what fetchLooks() found. It is smooth until paint() is through.
 * sunAt: where the light comes from. parent: the group it is added to. awake: nobody has to wake it any more. marks, waves: what the ground shows of those who
 * swim over it, the same for all worlds of a voyage
 */
export function createBody({ spec, maps }, { sunAt, parent, awake, marks, waves }) {
  const recipe = SURFACES[spec.surface];
  const lift = recipe.lift ?? 0;
  const { deep = recipe.deep ?? 0, shell = recipe.shell ?? false } = spec;
  const air = createAir(spec.air);
  const record = createRecord(spec, { air: air.colour, awake });
  const { position, radius } = record;
  const toSun = v3().copy(sunAt).sub(position).normalize();
  const spin = createSpin(spec, { position, toSun, still: recipe.still });
  parent.add(spin.group);

  const waking = createWaking(record);
  const dome = createDome(radius, lift);
  const clouds = createClouds(spec, recipe, lift);
  const photographs = maps && createPhotographs(spec, maps);
  const relief = createRelief(paintCode(spec.surface), {
    ingredients: {
      uSeed: { value: seedOf(spec.seed ?? 1) },
      uMix: { value: new THREE.Vector4(...(spec.mix ?? recipe.mix)) },
      uEye: { value: spin.inward(toSun.clone()) }, // the side that always faces the star
      ...photographs?.uniforms,
    },
    lift,
    deep: recipe.gas ? 0 : deep,
    shell,
    photographs,
  });
  const ice = shell ? createIce({ radius, inward: spin.inward }) : null;
  const uniforms = {
    ...relief.uniforms,
    ...ice?.uniforms,
    ...waking.uniforms,
    ...dome.uniforms,
    ...clouds.uniforms,
    ...air.uniforms,
    ...marks.uniforms,
    ...waves.uniforms,
    ...(spec.ring && ringUniforms(spec.ring, spin.axis)),
    uInk: { value: spec.ink.map(linear) },
    uR: { value: radius },
    uFine: { value: radius / 1200 },
    uCtr: { value: position },
    uSunlight: { value: spec.light ? v3(...spec.light) : groundLight() },
  };
  const defines = definesFor(recipe, { clouds: clouds.source, air: spec.air, ring: spec.ring, shell });

  const ground = add(new THREE.Mesh(dome.geometry, createGroundMaterial(recipe, { uniforms, defines })), 0, spin.group);
  clouds.addShell({ uniforms, defines, geometry: dome.geometry, parent: spin.group });
  air.addShell(uniforms, radius, spin.group);
  const { stand, sense } = spin;
  const rings = spec.ring ? createRings(spec.ring, { radius, position, stand, sense, uniforms, parent }) : null;

  const toEye = v3();
  /** in units above the radius. at: which reading of the heights */
  const solidOf = (at, p) => at(spin.inward(toEye.copy(p).sub(position))) * radius;
  const heightOf = (at, p) => (recipe.sea ? Math.max(0, solidOf(at, p)) : solidOf(at, p));
  return Object.assign(record, {
    axis: spin.axis,
    highest: lift * radius,
    stuff: spec.stuff ?? recipe.stuff,
    deep: deep * radius,
    level: shell ? -WATERLINE * deep * radius : 0,
    ice,
    roof: shell ? -UNDERSIDE * deep * radius : 0,
    isOpen: (p) => deep > 0 && record.wake >= 1 && (!ice || ice.openAt(toEye.copy(p).sub(position)) > 0),
    ring: rings && { inner: rings.inner, outer: rings.outer, axis: spin.axis },
    uniforms,
    ground: (p) => heightOf(relief.at, p),
    exactGround: (p) => heightOf(relief.exactAt, p),
    floor: (p) => (recipe.gas ? BOTTOMLESS * deep * radius : solidOf(relief.floorAt, p)),
    exactFloor: (p) => (recipe.gas ? BOTTOMLESS * deep * radius : solidOf(relief.exactFloorAt, p)),
    paint: relief.paint,
    stream: relief.stream,
    finish: relief.finish,
    update(dt, eye, time) {
      spin.turn(dt);
      const distance = toEye.copy(eye).sub(position).length();
      spin.inward(toEye).normalize();
      waking.update(spin.group.quaternion);
      ground.geometry = dome.aim(toEye, distance);
      clouds.update(time, distance, ground.geometry, waking.uniforms.uWake.value > 0);
      relief.update(dt, distance / radius, toEye);
      ice?.update(dt);
      rings?.update(eye);
    },
    dispose() {
      ground.material.dispose();
      for (const part of [relief, photographs, clouds, air, rings]) part?.dispose();
      parent.remove(spin.group);
    },
  });
}
