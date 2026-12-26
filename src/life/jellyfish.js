// Drifters after real ones, from the moon jelly to a siphonophore longer than ten whales. They light up when a song reaches them or somebody brushes past.
import * as THREE from 'three';
import { clamp, v3 } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { createDrifters } from './jellyfish/drifters.js';
import { KINDS } from './jellyfish/kinds.js';
import { createCall } from './jellyfish/light.js';
import { createSettler, SIGHT, upAt } from './jellyfish/places.js';
import { createSiphonophores } from './jellyfish/siphonophore.js';

export const JELLY_KINDS = [...Object.keys(KINDS), 'siphonophore'];

const LOOKS = 3; // so many of them look around in every frame

/**
 * @param {object} world
 * @param {THREE.Object3D} parent
 * @param {{ places?: { position: THREE.Vector3, radius?: number }[] }} [options]  places: landmarks where they gather as well
 */
export function createJellyfish(world, parent, { places = [] } = {}) {
  const random = createRandom(20011);
  const group = new THREE.Group();
  parent.add(group);
  const call = createCall();
  const drifters = createDrifters(random, call, group);
  const { chains, ...siphonophores } = createSiphonophores(random, call, group);
  const settle = createSettler(world, places, random);
  const { list } = drifters;
  const q = v3();
  let turn = 0;
  let heard = 0; // sounds so far

  /**
   * Drifters that are far out of sight turn up again near the next cloud or world. Where there is none they stay where they were, or nobody would be
   * there when you come back
   */
  function resettle(jelly, eye) {
    if (jelly.position.distanceTo(eye) < 2 * SIGHT) return;
    const leader = drifters.leaderOf(jelly);
    if (leader === jelly) jelly.home = settle(jelly.position, eye, [24, 210]) ?? jelly.home;
    else if (leader.home && leader.position.distanceTo(eye) > SIGHT * 0.8 && leader.position.distanceTo(jelly.position) > 60) {
      jelly.position.copy(leader.position).add(random.ball(q).multiplyScalar(16));
      jelly.home = leader.home;
    }
  }
  function resettleChain(chain, eye) {
    if (chain.position.distanceTo(eye) <= 3000) return;
    const home = settle(chain.position, eye, [70, 260]);
    if (!home) return;
    chain.home = home;
    // it swims off in another direction, more level than up or down
    random.ball(chain.along);
    upAt(chain.position, home, q);
    chain.along.addScaledVector(q, -0.65 * chain.along.dot(q)).normalize();
  }

  return {
    list,
    chains,
    /** a sound left `from`: they light up one after the other as it reaches them */
    hear(from, time, strength = 1) {
      const i = heard++ % call.uCall.value.length;
      call.uCall.value[i].set(from.x, from.y, from.z, time);
      call.uCalled.value[i] = clamp(strength);
    },
    /** the closest one, for calves that like to play */
    nearest(position, range) {
      let best = null;
      for (const jelly of list) {
        const d = jelly.position.distanceTo(position);
        if (d < range) [best, range] = [jelly, d];
      }
      return best;
    },
    /** bodies: the large animals close to you, which push them aside */
    update(dt, eye, bodies = []) {
      for (let k = 0; k < LOOKS; k++) resettle(list[turn++ % list.length], eye);
      resettleChain(chains[turn % chains.length], eye);
      drifters.update(dt, eye, bodies);
      siphonophores.update(dt, eye, bodies);
    },
    dispose() {
      parent.remove(group);
      drifters.dispose();
      siphonophores.dispose();
    },
  };
}
