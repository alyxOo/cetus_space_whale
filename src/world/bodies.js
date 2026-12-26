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
import { createSea } from './bodies/sea.js';
import { createSpin } from './bodies/spin.js';
import { createWaking } from './bodies/waking.js';
import { createRings, ringUniforms } from './rings.js';
import { paintCode, SURFACES } from './surfaces.js';

export { fetchLooks } from './bodies/photographs.js';
export { globe } from './bodies/spin.js';
export { prepareWeather } from './bodies/weather.js';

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
  MARK_STEPS: byTier(0, 6, 9),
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
  const air = createAir(spec.air);
  const record = createRecord(spec, { air: air.colour, awake });
  const { position, radius } = record;
  const sea = createSea(spec, recipe, radius);
  const { shell } = sea;
  const toSun = v3().copy(sunAt).sub(position).normalize();
  const spin = createSpin(spec, { position, toSun, still: recipe.still });
  parent.add(spin.group);

  const waking = createWaking(record);
  const dome = createDome(radius, lift, spin.inward);
  const clouds = createClouds(spec, recipe, lift);
  const photographs = maps && createPhotographs(spec, maps);
  const relief = createRelief(paintCode(spec.surface), {
    ingredients: {
      uSeed: { value: seedOf(spec.seed ?? 1) },
      uMix: { value: new THREE.Vector4(...(spec.mix ?? recipe.mix)) },
      uEye: { value: spin.inward(toSun.clone()) }, // the side that always faces the star
      ...photographs?.uniforms,
    },
    radius,
    lift,
    deep: recipe.gas ? 0 : sea.share,
    shell,
    photographs,
  });
  const heightAt = (d) => relief.exactAt(d) * radius;
  const ice = shell ? createIce({ radius, ...sea.facts, heightAt, isAwake: () => record.wake >= 1, inward: spin.inward }) : null;
  const uniforms = {
    ...relief.uniforms,
    ...sea.uniforms,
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
  ground.onBeforeRender = dome.trim;
  sea.draw(ground, { uniforms, defines, geometry: dome.geometry, trim: dome.trim, parent: spin.group });
  ice?.draw({ uniforms, defines, parent: spin.group }, { ink: (spec.fallback ?? spec).ink, air: spec.air ? air.colour : v3() });
  clouds.addShell({ uniforms, defines, geometry: dome.geometry, trim: dome.trim, parent: spin.group });
  air.addShell(uniforms, radius, spin.group);
  const { stand, sense } = spin;
  const rings = spec.ring ? createRings(spec.ring, { radius, position, stand, sense, uniforms, parent }) : null;

  const toEye = v3();
  /** in units above the radius. at: which reading of the heights */
  const solidOf = (at, p) => at(spin.inward(toEye.copy(p).sub(position))) * radius;
  const heightOf = (at, p) => (recipe.sea ? Math.max(0, solidOf(at, p)) : solidOf(at, p));
  const holeAt = (p) => ice.openAt(toEye.copy(p).sub(position));
  return Object.assign(record, {
    weather: clouds.source,
    axis: spin.axis,
    highest: lift * radius,
    stuff: spec.stuff ?? recipe.stuff,
    ...sea.facts,
    ice,
    isOpen: (p) => sea.share > 0 && record.wake >= 1 && (ice ? holeAt(p) > 0 : !recipe.sea || solidOf(relief.exactAt, p) < 0),
    ring: rings && { inner: rings.inner, outer: rings.outer, axis: spin.axis },
    uniforms,
    ground: (p) => heightOf(relief.at, p),
    exactGround: (p) => heightOf(relief.exactAt, p),
    own: {
      group: spin.group,
      inward: spin.inward,
      outward: spin.outward,
      carry: spin.carry,
      height: (d) => relief.at(d) * radius,
      isReady: relief.isReady,
      readMask: relief.readMask,
    },
    floor: sea.floorFrom((p) => solidOf(relief.floorAt, p)),
    exactFloor: sea.floorFrom((p) => solidOf(relief.exactFloorAt, p)),
    ceiling: sea.ceilingFrom((p) => spin.inward(toEye.copy(p).sub(position)).normalize(), holeAt),
    dive: sea.show,
    paint: relief.paint,
    stream: relief.stream,
    finish: relief.finish,
    update(dt, eye, time) {
      spin.turn(dt);
      const distance = toEye.copy(eye).sub(position).length();
      spin.inward(toEye).normalize();
      waking.update(spin.group.quaternion);
      ground.geometry = dome.aim(toEye, distance, eye);
      sea.update(dt, { eye, wake: record.wake });
      clouds.update(time, distance, ground.geometry, waking.uniforms.uWake.value > 0);
      relief.update(dt, distance / radius, toEye);
      ice?.update(dt);
      rings?.update(eye);
    },
    dispose() {
      ground.material.dispose();
      for (const part of [relief, photographs, clouds, air, rings, sea, ice]) part?.dispose();
      parent.remove(spin.group);
    },
  });
}
