// Loose rocks: many near worlds, a few in between. You can butt them aside. The same rocks are used again ahead of you, far enough away that nobody sees it.
import * as THREE from 'three';
import { ROCKS } from '../config.js';
import { ceil, exp, max, min, pow, v3 } from '../core/math.js';
import { chance, random } from '../core/random.js';
import { add, createMaterial, instanced } from '../render/material.js';
import { byTier } from '../render/stage.js';
import { createStones, STONE, TURN } from './stone.js';

const SHAPES = 3; // different stones
const NOWHERE = v3(0, -1e7, 0);
const CROWDED = 1.6; // radii above the ground. Up to there the rocks lie thick around a world
const ALONE = 0.72; // how often nothing comes when it is the turn of a rock out in open space
const PER_FRAME = 2; // so many rocks are looked at to see whether they are still of use
const GROWING = 0.8; // how much of its size a rock gets in a second, so that none of them pops up
const DRAG = 0.45; // how fast a rock that was pushed loses its speed
const BASE = 3000; // the point that all places are counted from moves on with the eye when it is farther away than this

const TUMBLING = `
  ${TURN}
  attribute vec4 aA,aS;
  centroid varying vec3 vP,vN,vW;
  varying vec3 vC;varying mat3 vR;
  void main(){
    vR=turn(normalize(aS.xyz+.01),uT*aS.w+aS.x*9.);vP=position*(1.+aA.w*.12);vN=vR*normal;
    vC=aS.xyz;
              vec4 p=vec4(vR*position*aA.w+aA.xyz,1.);vW=(modelMatrix*p).xyz;gl_Position=projectionMatrix*modelViewMatrix*p;}`;

/** rocks of one shape in one mesh. They read where they are from `at`: position and radius */
function createRockMesh(count, shape) {
  const stones = createStones(count, byTier(6, 9, 11), shape * 3 + 1);
  const at = instanced(count * 4, 4).setUsage(THREE.DynamicDrawUsage);
  const traits = instanced(count * 4, 4); // the axis it tumbles about, and how fast
  for (let i = 0; i < count; i++) traits.setXYZW(i, random.span(-1, 1), random.span(-1, 1), random.span(-1, 1), random.span(0.05, 0.32));
  stones.setAttribute('aA', at);
  stones.setAttribute('aS', traits);
  return { mesh: new THREE.Mesh(stones, createMaterial({ defines: { ICE: 0 }, vs: TUMBLING, fs: STONE })), at };
}

/** finds a new place ahead for a rock that is of no use any more. Returns false if there is none this time */
function createFinder(world) {
  const spot = v3();
  return (rock, eye, forward) => {
    const body = world.nearest(eye);
    const isNear = world.altitude(eye, body) < body.radius * CROWDED;
    // around a world they lie thick, in open space only a few pass by, and never right in the way
    if (!isNear && chance() < ALONE) return false;
    const distance = isNear ? chance.span(ROCKS.near * 1.6, 1300) : chance.span(ROCKS.far * 0.6, ROCKS.far);
    chance.ball(spot).normalize().addScaledVector(forward, 1.1).normalize().multiplyScalar(distance).add(eye);
    const radius = 1.3 + pow(chance(), 3) * (isNear ? 13 : 26);
    if (isNear) {
      const height = world.altitude(spot, body);
      if (height < 30 + radius || height > body.radius * 0.9) return false;
    } else if (world.room(spot) < 200) return false;
    rock.position.copy(spot);
    rock.velocity.set(0, 0, 0);
    Object.assign(rock, { radius, loose: false, grown: 0 });
    return true;
  };
}

export function createRocks(world, parent) {
  const each = ceil((ROCKS.count * byTier(0.6, 1, 1)) / SHAPES);
  const list = [];
  const meshes = [];
  for (let shape = 0; shape < SHAPES; shape++) {
    const { mesh, at } = createRockMesh(each, shape);
    meshes.push(add(mesh, 0, parent));
    for (let i = 0; i < each; i++) list.push({ position: NOWHERE.clone(), velocity: v3(), radius: 0, at, i, loose: false, grown: 0 });
  }
  const place = createFinder(world);
  const way = v3();
  const base = v3(); // far out in space the numbers of a graphics card are too rough to count from the origin
  /** writes a rock down for the graphics card */
  const show = ({ at, i, position }, radius) => {
    at.setXYZW(i, position.x - base.x, position.y - base.y, position.z - base.z, radius);
    at.needsUpdate = true;
  };
  function moveBase(eye) {
    base.copy(eye);
    for (const mesh of meshes) mesh.position.copy(base);
    for (const rock of list) if (rock.radius) show(rock, max(0.001, rock.radius * rock.grown));
  }
  /** a rock without a size is not seen */
  const hide = ({ at, i }) => {
    at.setW(i, 0);
    at.needsUpdate = true;
  };
  let next = 0;
  /** takes a rock that is far away or behind you and puts it somewhere ahead */
  function use(rock, eye, forward) {
    const far = rock.position.distanceTo(eye);
    const isBehind = way.subVectors(rock.position, eye).dot(forward) < 0;
    if (!rock.radius || far > ROCKS.far * 1.15 || (isBehind && far > 700)) if (!place(rock, eye, forward)) rock.radius = 0;
    if (!rock.radius) hide(rock);
  }
  function move(rock, dt) {
    if (!rock.radius || (rock.grown >= 1 && !rock.loose)) return;
    rock.grown = min(1, rock.grown + dt * GROWING);
    if (rock.loose) {
      rock.position.addScaledVector(rock.velocity, dt);
      rock.velocity.multiplyScalar(exp(-dt * DRAG));
      if (rock.velocity.lengthSq() < 0.2) rock.loose = false;
    }
    show(rock, max(0.001, rock.radius * rock.grown));
  }

  return {
    list,
    /** the rock that something of the given size touches, or null */
    touch(p, size) {
      for (const rock of list) if (rock.radius && rock.position.distanceToSquared(p) < (rock.radius * 1.08 + size) ** 2) return rock;
      return null;
    },
    push(rock, direction, speed) {
      rock.velocity.copy(direction).multiplyScalar(speed);
      rock.loose = true;
    },
    update(dt, eye, forward) {
      if (base.distanceToSquared(eye) > BASE ** 2) moveBase(eye);
      for (let n = 0; n < PER_FRAME; n++) use(list[(next = (next + 1) % list.length)], eye, forward);
      for (const rock of list) move(rock, dt);
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
