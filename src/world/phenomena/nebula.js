// A nebula as a landmark. The picture itself marches through its gas, see render/gas.js. Here stands the rest: the stars in it, and the sparks
// around you.
import { linear, max, v3 } from '../../core/math.js';
import { NEBULAE } from '../../data/nebulae.js';
import { GAS_AT, gasUniforms } from '../../render/gas.js';
import { byTier } from '../../render/stage.js';
import { createGlow } from './parts/glow.js';
import { createGrains } from './parts/grains.js';
import { createGroup, disposeGroup } from './parts/space.js';

const NEAR = 1.05; // radii from its middle. Farther out nobody is close to a spark
const SPIKES = 'exp(-abs(q.x)*70.)*exp(-abs(q.y)*7.)+exp(-abs(q.y)*70.)*exp(-abs(q.x)*7.)';

export function nebula(entry, { random, world }) {
  const { position, radius, gas, stretch } = entry;
  const { stars = [], sparks } = NEBULAE[gas];
  const group = createGroup(position, radius); // in there everything counts in its radius
  for (const [x, y, z, size] of stars)
    createGlow({
      at: v3(x * stretch[0], y * stretch[1], z * stretch[2]),
      radius: size,
      parent: group,
      fall: `vec3(.70,.85,1.)*(exp(-r*24.)*3.2+exp(-r*6.)*.32+.8*(${SPIKES}))`,
    });
  // they are where the gas is thick, along the threads and in the shells
  const grains = createGrains(byTier(170, 340, 520), random, {
    parent: group,
    box: 700,
    size: 1.1,
    uniforms: {
      uGasLook: gasUniforms.uGasLook,
      uGasRow: { value: max(0, world.clouds.indexOf(entry)) }, // its row in that table
      uGasWide: { value: v3(...stretch) },
      uSparks: { value: sparks.map(linear) },
    },
    inside: `${GAS_AT}uniform float uGasRow;uniform vec3 uGasWide,uSparks[2];float inside(vec3 p){takeGas(int(uGasRow));return gasAt(p/uGasWide);}`,
    colour: 'vec3 grain(float h){return h<.6?uSparks[0]:uSparks[1];}',
  });
  return {
    group,
    update(dt, eye) {
      grains.visible &&= eye.length() < NEAR;
    },
    dispose: () => disposeGroup(group),
  };
}
