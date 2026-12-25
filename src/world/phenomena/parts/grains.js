// Grains around the eye, for when you are inside something. You see by them that you move.
import { v3 } from '../../../core/math.js';
import { GLOW, instanced, quad } from '../../../render/material.js';
import { shared } from '../../../render/stage.js';
import { addPart, wrapInto } from './space.js';
import { SPARK, SPRITE } from './sprites.js';

/**
 * They are the only things of a landmark with a size in units of the world: you do not grow with the sky. They fill two boxes that move with the eye, wrapped, so
 * they stand still in space:
 * every other grain lies in a box four times as wide and is larger. So there is something right beside you and something on the way to the far stars.
 * The boxes lie more ahead of the eye than behind it, so that few grains are enough. Nobody has to draw them from far away, that is what userData.onlyNear says.
 * box: how wide the small one is, size: how large a grain, drawn: how far it is drawn out along its way (0 for a round spark), all in units of the world.
 * inside: GLSL `float inside(vec3 p)`, 0..1, how dense the thing is at p. drift: how the grains move, in units of the landmark a second. It may change at any time
 */
export function createGrains(
  count,
  random,
  { box, inside, colour = 'vec3 grain(float h){return vec3(1.);}', uniforms = {}, size = 0.5, drawn = 0, drift = v3(), order = 6, parent },
) {
  const seeds = Array.from({ length: count * 4 }, () => random());
  const geometry = quad();
  geometry.setAttribute('aSeed', instanced(seeds, 4));
  geometry.instanceCount = count;
  const small = box / parent.getWorldScale(v3()).x;
  const large = small * 4;
  const moved = v3();
  const shift = v3(); // from the eye to the corner of the boxes, kept small
  let time = shared.uT.value;
  const grains = addPart(
    geometry,
    {
      ...GLOW,
      uniforms: { ...uniforms, uShift: { value: shift }, uDrift: { value: drift } },
      before(eye) {
        moved.addScaledVector(drift, shared.uT.value - time);
        time = shared.uT.value;
        shift.subVectors(moved, eye);
        wrapInto(large, shift);
      },
      vs: `
        attribute vec4 aSeed;
        uniform vec3 uShift,uDrift;
        varying vec2 vQ;varying vec4 vC;
        ${SPRITE}${inside}${colour}
        void main(){
          float wide=float(gl_InstanceID%2)*3.+1.,B=${small.toFixed(3)}*wide;
          vec3 c=vec3(modelViewMatrix[0].z,modelViewMatrix[1].z,modelViewMatrix[2].z)*-.32*B/UNIT,
            e=mod(aSeed.xyz*B+uShift-c+B*.5,B)-B*.5+c,m=mat3(modelViewMatrix)*e;
          float k=inside(uEye+e),u=length(e)*UNIT,
            r=min(${size.toFixed(2)}*wide*(.4+1.6*pow(aSeed.w,4.)),u*${drawn ? '.005' : '.016'})*step(.003,k);
          vQ=position.xy;
          vC=vec4(grain(fract(aSeed.w*57.)),k*(1.-smoothstep(.34*B,.5*B,distance(e,c)))*smoothstep(3.,20.,u));
          vC.a*=${drawn ? `streak(m,normalize(mat3(modelViewMatrix)*uDrift)*wide*${(drawn / 2).toFixed(1)},r,vQ)` : 'card(m,r,vQ)'};
        }`,
      fs: `varying vec2 vQ;varying vec4 vC;${SPARK}void main(){gl_FragColor=vec4(vC.rgb*spark(vQ),vC.a);}`,
    },
    order,
    parent,
  );
  grains.userData.onlyNear = true;
  return grains;
}
