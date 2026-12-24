// A comet on a long round trip between the worlds. The blue tail of gas points straight away from the sun, the pale one of dust
// lags behind and curls. Inside the tails you are carried along with the comet.
import * as THREE from 'three';
import { max, min, v3 } from '../../core/math.js';
import { add, createMaterial } from '../../render/material.js';
import { byTier, shared } from '../../render/stage.js';
import { createBeam, createGlow, createGroup, disposeGroup } from './kit.js';
import { createStone, STONE, TURN } from './stones.js';
import { createTail } from './tail.js';

const SPEED = 165; // units a second
const CORE = 38;

export function comet({ path, start = 0 }, { random }) {
  const group = createGroup();
  const curve = new THREE.CatmullRomCurve3(
    path.map((p) => v3(...p)),
    true,
    'centripetal',
  );
  curve.arcLengthDivisions = 400;
  const whole = curve.getLength();
  const position = curve.getPointAt(start % 1);
  const velocity = v3();
  const away = v3(1, 0, 0);
  const side = v3(0, 1, 0);
  const up = v3(0, 0, 1);
  const gasAxis = v3(7200, 0, 0);
  const dustAxis = v3(5200, 0, 0);

  const nucleus = add(
    new THREE.Mesh(
      createStone(byTier(8, 14, 22), 4.2),
      createMaterial({
        defines: { ICE: 0 },
        vs: `${TURN}centroid varying vec3 vP,vN,vW;varying vec3 vC;varying mat3 vR;void main(){vR=turn(normalize(vec3(.3,.9,.2)),uT*.16);vP=position*2.4;vN=vR*normal;vC=vec3(.31,.62,.17);
          vec3 p=vR*position*${CORE.toFixed(1)};vW=p+modelMatrix[3].xyz;gl_Position=projectionMatrix*(viewMatrix*vec4(0.)+vec4(mat3(viewMatrix)*(vW-cameraPosition),1.));}`,
        fs: STONE,
      }),
    ),
    0,
    group,
  );
  const gas = createTail(random, {
    parent: group,
    from: position,
    axis: gasAxis,
    side,
    up,
    wide: [70, 420],
    tint: ['vec3(.55,.90,1.)', 'vec3(.10,.55,1.)', 'vec3(.22,.16,1.)'],
    flow: 900,
    count: [900, 1900, 3200],
    sparks: 2.4,
    puffs: 150,
  });
  const dust = createTail(random, {
    parent: group,
    from: position,
    axis: dustAxis,
    side,
    up,
    bend: { curl: 2600 },
    wide: [80, 760],
    tint: ['vec3(1.,.86,.62)', 'vec3(1.,.55,.30)', 'vec3(1.,.22,.42)'],
    flow: 260,
    count: [900, 1900, 3200],
    sparks: 3,
    puffs: 240,
  });
  // the thin straight streamers inside the blue tail
  createBeam({
    from: position,
    axis: away,
    length: 9000,
    wide: [60, 520],
    parent: group,
    shade: `vec4 shade(float x,float t){float n=VOL(vec3(x*.9,t*1.7-uT*.10,.4)).g*.6+VOL(vec3(x*2.6,t*.9-uT*.07,.8)).g*.4;return vec4(mix(vec3(.45,.85,1.),vec3(.12,.25,1.),t)*smoothstep(.40,.68,n)*(1.-x*x),.42*smoothstep(0.,.02,t)*pow(max(1.-t,1e-4),1.5));}`,
  });
  createGlow({
    at: position,
    radius: 620,
    parent: group,
    fall: '(vec3(.45,.95,.85)*(exp(-r*7.)*.85+exp(-r*22.)*1.1)*(.8+.4*VOL(vec3(q*.4,uT*.02)).g)+vec3(.10,.35,.9)*exp(-r*3.2)*.16)*(.16+.84*smoothstep(90.,700.,distance(cameraPosition,uAt)))',
  });
  // jets of steam on the side that the sun warms
  const jets = [v3(-0.8, 0.5, 0.2), v3(-0.7, -0.5, 0.4), v3(-0.9, 0.1, -0.5)].map((lean) => {
    const axis = v3(1, 0, 0);
    createBeam({
      from: position,
      axis,
      length: 260,
      wide: [6, 70],
      parent: group,
      shade: `vec4 shade(float x,float t){float n=VOL(vec3(x*.5,t*1.2-uT*.35,.6)).g;return vec4(vec3(.75,.95,1.)*exp(-x*x*4.)*smoothstep(.34,.66,n),.55*smoothstep(.08,.2,t)*pow(max(1.-t,1e-4),1.4));}`,
    });
    return { axis, lean };
  });

  const ahead = v3();
  const middle = v3();
  const flow = v3();
  let share = start % 1;
  let since = 0;
  const settle = () => {
    curve.getPointAt(share, position);
    curve.getTangentAt(share, velocity).multiplyScalar(SPEED);
    away.copy(position).sub(shared.uSunP.value).normalize();
    // side: against the direction of travel, at right angles to the tail
    side.copy(velocity).negate().addScaledVector(away, velocity.dot(away)).normalize();
    up.crossVectors(away, side);
    gasAxis.copy(away).multiplyScalar(7200);
    dustAxis.copy(away).multiplyScalar(5200);
    gas.drift.copy(velocity).addScaledVector(away, 320);
    dust.drift.copy(velocity).addScaledVector(away, 90);
    nucleus.position.copy(position);
    for (const { axis, lean } of jets)
      axis.copy(away).multiplyScalar(lean.x).addScaledVector(side, lean.y).addScaledVector(up, lean.z).normalize();
  };
  settle();
  return {
    group,
    position,
    velocity,
    sight: 70000,
    /** events: 'ride' when you come into a tail */
    update(dt, eye, player, tell) {
      share = (share + (SPEED * dt) / whole) % 1;
      settle();
      since += dt;
      const inTail = player && max(gas.at(player.position, middle).depth, dust.at(player.position, middle).depth) > 0.3;
      if (inTail && since > 12) tell?.('ride');
      if (inTail) since = 0;
    },
    current(p, out) {
      const blue = gas.at(p, middle).depth;
      const pale = dust.at(p, middle);
      const depth = max(blue, pale.depth);
      if (depth > 0) {
        out.addScaledVector(velocity, min(1, depth * 2)).addScaledVector(away, 28 * blue);
        if (pale.depth > blue) out.addScaledVector(dust.along(pale.t, flow), 24 * pale.depth);
      }
      // nobody swims through the nucleus
      const d = ahead.subVectors(p, position).length();
      if (d < CORE * 2.2) out.addScaledVector(ahead.divideScalar(max(d, 1)), 160 * (1 - d / (CORE * 2.2)));
      return out;
    },
    room: (p) => 380 + max(0, min(p.distanceTo(position) - 700, gas.at(p, middle).distance, dust.at(p, middle).distance)),
    dispose: () => disposeGroup(group),
  };
}
