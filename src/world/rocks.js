// Loose rocks: many near worlds, a few in between. You can butt them aside. The same rocks are used again ahead of you, far enough away that nobody sees it.
import * as THREE from 'three';
import { ROCKS } from '../config.js';
import { exp, max, min, pow, v3 } from '../core/math.js';
import { chance, random } from '../core/random.js';
import { add, createMaterial, instanced } from '../render/material.js';
import { byTier } from '../render/stage.js';
import { createStone, STONE, TURN } from './stone.js';

export function createRocks(world, parent) {
  const SHAPES = 3;
  const each = Math.ceil((ROCKS.count * byTier(0.6, 1, 1)) / SHAPES);
  const list = [];
  const meshes = [];
  for (let shape = 0; shape < SHAPES; shape++) {
    const stone = createStone(byTier(6, 9, 11), shape * 3 + 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(stone.index);
    for (const name of ['position', 'normal']) g.setAttribute(name, stone.attributes[name]);
    const at = instanced(each * 4, 4);
    const traits = instanced(each * 4, 4);
    at.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < each; i++) {
      traits.setXYZW(i, random.span(-1, 1), random.span(-1, 1), random.span(-1, 1), random.span(0.05, 0.32));
      list.push({ position: v3(0, -1e7, 0), velocity: v3(), radius: 0, at, i, loose: false, grown: 0 });
    }
    g.setAttribute('aA', at);
    g.setAttribute('aS', traits);
    g.instanceCount = each;
    meshes.push(
      add(
        new THREE.Mesh(
          g,
          createMaterial({
            defines: { ICE: 0 },
            vs: `${TURN}attribute vec4 aA,aS;centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;void main(){vR=turn(normalize(aS.xyz+.01),uT*aS.w+aS.x*9.);vP=position*(1.+aA.w*.12);vN=vR*normal;vC=aS.xyz;
              vW=vR*position*aA.w+aA.xyz;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(vW-cameraPosition),1.);}`,
            fs: STONE,
          }),
        ),
        0,
        parent,
      ),
    );
  }

  const spot = v3();
  let next = 0;
  function place(rock, eye, forward) {
    const body = world.nearest(eye);
    const height = body ? world.altitude(eye, body) : Infinity;
    const nearWorld = body && height < body.radius * 1.6;
    // around a world they lie thick, in open space only a few pass by, and never right in the way
    if (!nearWorld && chance() < 0.72) return false;
    const distance = nearWorld ? chance.span(ROCKS.near * 1.6, 1300) : chance.span(ROCKS.far * 0.6, ROCKS.far);
    chance.ball(spot).normalize().addScaledVector(forward, 1.1).normalize().multiplyScalar(distance).add(eye);
    const radius = 1.3 + pow(chance(), 3) * (nearWorld ? 13 : 26);
    if (nearWorld) {
      const h = world.altitude(spot, body);
      if (h < 30 + radius || h > body.radius * 0.9) return false;
    } else if (world.room(spot) < 200) return false;
    rock.position.copy(spot);
    rock.velocity.set(0, 0, 0);
    rock.radius = radius;
    rock.loose = false;
    rock.grown = 0;
    return true;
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
      for (let n = 0; n < 2; n++) {
        const rock = list[(next = (next + 1) % list.length)];
        const far = rock.position.distanceTo(eye);
        const behind = spot.subVectors(rock.position, eye).dot(forward) < 0;
        if (!rock.radius || far > ROCKS.far * 1.15 || (behind && far > 700)) if (!place(rock, eye, forward)) rock.radius = 0;
        if (!rock.radius) {
          rock.at.setW(rock.i, 0);
          rock.at.needsUpdate = true;
        }
      }
      for (const rock of list) {
        if (!rock.radius || (rock.grown >= 1 && !rock.loose)) continue;
        rock.grown = min(1, rock.grown + dt * 0.8);
        if (rock.loose) {
          rock.position.addScaledVector(rock.velocity, dt);
          rock.velocity.multiplyScalar(exp(-dt * 0.45));
          if (rock.velocity.lengthSq() < 0.2) rock.loose = false;
        }
        rock.at.setXYZW(rock.i, rock.position.x, rock.position.y, rock.position.z, max(0.001, rock.radius * rock.grown));
        rock.at.needsUpdate = true;
      }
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
