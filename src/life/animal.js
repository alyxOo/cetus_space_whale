// One animal: its shape, its skin, its pose, and the handful of values that others set to move it. See ARCHITECTURE.md for the contract.
import * as THREE from 'three';
import { clamp, damp, PI, sin, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { finish } from '../core/slices.js';
import { SPECIES } from '../data/species.js';
import { add } from '../render/material.js';
import { scene } from '../render/stage.js';
import { growAnimal } from './anatomy.js';
import { createLook } from './animal/look.js';
import { bendPoint, createMotion } from './motion.js';
import { createPose } from './motion/bend.js';
import { createEyes } from './motion/eyes.js';
import { paintSkin, reliefOf, skinWidths } from './skins.js';
import { BODIES } from './species/index.js';
import { isBull, usualLength } from './steering.js';

/** @typedef {ReturnType<typeof createAnimal>} Animal */

/** @type {Map<string, import('./anatomy.js').Shape>} */
const shapes = new Map();
/** What of an animal can be seen in its shape. The tall fin and the tusk come later in life. options: see createAnimal() */
const variantOf = (species, { seed = 1, age = 'adult', youth = 1, bull = isBull(species, seed) }) =>
  age === 'calf' ? { bull: false, young: youth } : { bull: bull && !!SPECIES[species].males?.share, young: 0 };
/**
 * Builds the shape of an animal in slices. All of a kind that look alike share it, so whoever comes later finds it here
 * @param {string} species
 * @param {Parameters<typeof createAnimal>[1]} options
 */
export function* growShape(species, options) {
  const { detail = 'high' } = options;
  const variant = variantOf(species, options);
  const key = [species, detail, variant.bull, variant.young].join();
  if (!shapes.has(key)) {
    const shape = yield* growAnimal(species, SPECIES[species].length, detail, variant);
    if (!shapes.has(key)) shapes.set(key, shape); // or somebody has needed it at once meanwhile
  }
  return shapes.get(key);
}

const Z = v3(0, 0, 1);
const spin = new THREE.Quaternion();
const inverse = new THREE.Quaternion();
const local = v3();

/**
 * @param {string} species
 * @param {object} [options]
 * @param {number} [options.seed]  decides over its skin, its sex and its habits
 * @param {'high' | 'mid' | 'low'} [options.detail]
 * @param {'adult' | 'calf'} [options.age]
 * @param {number} [options.youth]  of a calf: 1 is built and coloured like a newborn, 0 like a grown one
 * @param {number} [options.scale]  how long it is, as a share of what is usual for one like it
 * @param {boolean} [options.bull]  a grown male or not. If nobody says it, the seed decides
 * @param {THREE.Object3D} [options.parent]
 * @param {number | true} [options.skin]  how wide the picture of its skin is, true for the largest. Without it the detail decides
 */
export function createAnimal(species, options = {}) {
  const { seed = 1, detail = 'high', age = 'adult', youth = 1, scale = 1, parent = scene, skin, bull = isBull(species, seed) } = options;
  const spec = SPECIES[species];
  const { flesh, gait } = BODIES[species];
  const isCalf = age === 'calf';
  const young = isCalf ? youth : 0;
  const size = scale * (isCalf ? (spec.young ?? 0.4) : usualLength(species, bull) / spec.length);
  const shape = finish(growShape(species, options));
  const widths = skinWidths(detail, young, skin);
  const paint = paintSkin(species, shape, seed, young, widths.colour);
  const slopes = reliefOf(species, shape, young, widths.relief);
  const pose = createPose(shape, gait);
  const { material, uniforms } = createLook(shape, pose, flesh, { slopes, paint: paint.texture });
  const mesh = add(new THREE.Mesh(shape.geometry, material), 0, parent);
  mesh.scale.setScalar(size);
  mesh.matrixAutoUpdate = false;
  const random = createRandom(seed * 101 + 3);
  const move = createMotion(pose, gait, isCalf ? size : 1, seed);
  const watch = createEyes(random);
  let breathing = random() * 9;

  /** what others wish for comes softly */
  const ease = (dt) => {
    // the mouth opens quickly and closes with some weight
    const jaw = pose.uJaw.value;
    const open = clamp(animal.gape) * shape.jawOpen;
    jaw[0] = damp(jaw[0], open, animal.gape * shape.jawOpen > jaw[0] ? 7 : 4.5, dt);
    pose.uCurl.value = damp(pose.uCurl.value, animal.gape > 0.12 ? 1 : 0, 2.4, dt);
    breathing += dt;
    pose.uPouch.value[0] = damp(pose.uPouch.value[0], animal.pouch + 0.012 * sin(breathing * 0.9), 5, dt);
    pose.uVoice.value = damp(pose.uVoice.value, animal.voice, 9, dt);
    uniforms.uSing.value = damp(uniforms.uSing.value, animal.voice, 6, dt);
    uniforms.uPulse.value += dt * 1.5;
    uniforms.uBlow.value = damp(uniforms.uBlow.value, animal.blow, 12, dt);
  };
  /** where a point of the resting body is now, in the world */
  const inWorld = (at, out, part, u) => mesh.localToWorld(bendPoint(pose, at, out, part, u));

  const animal = {
    species,
    spec,
    seed,
    age,
    youth: young,
    bull: bull && !isCalf,
    length: spec.length * size,
    girth: shape.girth * size,
    depth: shape.depth * size,
    mesh,
    uniforms,
    /* set by whoever moves it */
    position: v3(),
    heading: new THREE.Quaternion(),
    speed: 0,
    lean: 0,
    turned: 0,
    turnedGoal: 0,
    turnedSpeed: 0,
    gape: 0,
    pouch: 0,
    voice: 0,
    blow: 0,
    look: null,
    /* results */
    forward: v3(0, 0, 1),
    up: v3(0, 1, 0),
    right: v3(-1, 0, 0),
    mouth: v3(),
    blowholes: shape.holes.map(() => v3()),
    tips: shape.tips.map(() => v3()),
    gaze: { yaw: 0, pitch: 0 }, // where the head would like to turn
    axes() {
      animal.forward.set(0, 0, 1).applyQuaternion(animal.heading);
      animal.up.set(0, 1, 0).applyQuaternion(animal.heading);
      animal.right.set(-1, 0, 0).applyQuaternion(animal.heading);
      return animal;
    },
    /** moves the body for dt seconds. yaw: nose to the left, lift: nose up (rad/s), fast 0..1, effort -1 braking .. 1 pushing off, touch: see play/flight.js */
    swim(dt, { yaw = 0, lift = 0, fast = 0, effort = 0, touch = null } = {}) {
      let target = null;
      if (animal.look) {
        inverse.copy(mesh.quaternion).invert();
        target = local.copy(animal.look).sub(animal.position).applyQuaternion(inverse);
      }
      pose.uBlink.value = watch(dt, target, uniforms.uGaze.value, animal.gaze);
      move(animal, dt, { yaw, lift, fast, effort, touch });
      ease(dt);
      return animal;
    },
    /** a roll about its own axis, half a turn at a time. way: 1 to the right, -1 to the left */
    turnOver(halves = 1, way = 1) {
      animal.turnedGoal += PI * way * halves;
      return animal;
    },
    get onBack() {
      return Math.round(animal.turnedGoal / PI) % 2 !== 0;
    },
    /** writes everything to the mesh and finds the points that others need */
    place() {
      mesh.position.copy(animal.position);
      mesh.quaternion.copy(animal.heading).multiply(spin.setFromAxisAngle(Z, animal.lean + animal.turned));
      mesh.updateMatrix();
      mesh.updateMatrixWorld(true);
      inWorld(shape.mouth, animal.mouth);
      shape.holes.forEach((hole, i) => inWorld(hole, animal.blowholes[i]));
      shape.tips.forEach(({ at, part, u }, i) => inWorld(at, animal.tips[i], part, u));
      return animal;
    },
    /** where an eye is, in the world. index 0 left, 1 right */
    eyePosition: (index, out = v3()) => inWorld(shape.eyes[index].at, out),
    /** triangles, for the curious */
    triangles: shape.geometry.index.count / 3,
    dispose() {
      parent.remove(mesh);
      material.dispose();
      paint.dispose();
    },
  };
  return animal;
}
