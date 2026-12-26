// a plain painted sky for the lab scenes of life/
import { shared } from './kit.js';
import { paintCube } from '../src/render/bake.js';
export function startSky() {
  const sky = paintCube(
    64,
    'vec4 paint(vec3 d){return vec4(sqrt(mix(vec3(.010,.02,.05),vec3(.10,.03,.12),smoothstep(-.6,.8,d.y+.3*d.x))),1.);}',
    {
      uniforms: { uSeed: { value: [0, 0, 0] } },
    },
  );
  shared.uSky.value = sky.texture;
}
