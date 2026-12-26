// A comet on a long round trip between the worlds. The blue tail of gas points straight away from the sun, the pale one of dust
// lags behind and curls. Inside the tails you are carried along with the comet.
import { max, min, v3 } from '../../core/math.js';
import { byTier, shared } from '../../render/stage.js';
import { createStone, TURN } from '../stone.js';
import { createPath } from './comet/path.js';
import { createBeam } from './parts/beam.js';
import { createGlow } from './parts/glow.js';
import { addPart, createGroup, disposeGroup, keepOut } from './parts/space.js';
import { STONE } from './parts/stones.js';
import { createTail } from './parts/tail.js';

const SPEED = 165; // units a second
const CORE = 38;
const SOLID = { radius: CORE * 2.2, speed: 160, solid: CORE * 1.53 }; // how it keeps you out, with the highest lumps on it
const GAS = 7200; // how long the tails are
const DUST = 5200;
const QUIET = 12; // seconds outside of the tails, before coming back into one counts as another ride

function addCore(parent) {
  addPart(
    createStone(byTier(10, 18, 26), 4.2, true),
    {
      defines: { ICE: 0 },
      vs: `
        ${TURN}
        centroid varying vec3 vP,vN,vW;
        varying vec3 vC;varying mat3 vR;
        void main(){
          vR=turn(normalize(vec3(.3,.9,.2)),uT*.16); // it turns slowly about an axis that leans
          vP=position*2.4;vN=vR*normal;vC=vec3(.31,.62,.17);
          vec4 p=vec4(vR*position*${CORE.toFixed(1)},1.);
          vW=(modelMatrix*p).xyz;
          gl_Position=projectionMatrix*modelViewMatrix*p;
        }`,
      fs: STONE,
    },
    0,
    parent,
  );
}

/** Jets of steam on the side that the sun warms. lean: their direction, along the tail, to its side and up */
const addJets = (parent) =>
  [v3(-0.8, 0.5, 0.2), v3(-0.7, -0.5, 0.4), v3(-0.9, 0.1, -0.5)].map((lean) => {
    const axis = v3(1, 0, 0);
    createBeam({
      axis,
      length: 260,
      wide: [6, 70],
      parent,
      shade: `
        // a cone of vapour, brightest in its middle. It gets thinner on its way out, and puffs run along it
        vec4 shade(float x,float t){
          float n=VOL(vec3(x*.5,t*1.2-uT*.35,.6)).g;
          return vec4(
            vec3(.75,.95,1.)*exp(-x*x*4.)*smoothstep(.34,.66,n),
            .55*smoothstep(.08,.2,t)*pow(max(1.-t,1e-4),1.4));
        }`,
    });
    return { axis, lean };
  });

/** path: places on its way, as [x, y, z]. start: where on it the comet begins, 0..1 */
export function comet({ path, start = 0, scale }, { random, world }) {
  const group = createGroup(v3(), scale);
  const { position } = group; // the group travels
  const way = createPath(path, world.bodies);
  const velocity = v3();
  const away = v3(1, 0, 0);
  const side = v3(0, 1, 0);
  const up = v3(0, 0, 1);
  const gasAxis = v3(GAS, 0, 0);
  const dustAxis = v3(DUST, 0, 0);

  addCore(group);
  const gas = createTail(random, {
    parent: group,
    axis: gasAxis,
    side,
    up,
    wide: [70, 420],
    tint: ['vec3(.55,.90,1.)', 'vec3(.10,.55,1.)', 'vec3(.22,.16,1.)'],
    flow: 900,
    count: [900, 1900, 3200],
    sparks: 2.4,
    puffs: 150,
    drawn: 30,
  });
  const dust = createTail(random, {
    parent: group,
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
    axis: away,
    length: 9000,
    wide: [60, 520],
    parent: group,
    shade: `
      // streaks that run away from the Sun, from pale to deep blue
      vec4 shade(float x,float t){
        float n=VOL(vec3(x*.9,t*1.7-uT*.10,.4)).g*.6+VOL(vec3(x*2.6,t*.9-uT*.07,.8)).g*.4;
        return vec4(
          mix(vec3(.45,.85,1.),vec3(.12,.25,1.),t)*smoothstep(.40,.68,n)*(1.-x*x),
          .42*smoothstep(0.,.02,t)*pow(max(1.-t,1e-4),1.5));
      }`,
  });
  createGlow({
    radius: 620,
    parent: group,
    // green gas around the core, a wide blue veil, and little of both for whoever is in there
    fall: `
      (vec3(.45,.95,.85)*(exp(-r*7.)*.85+exp(-r*22.)*1.1)*(.8+.4*VOL(vec3(q*.4,uT*.02)).g)
        +vec3(.10,.35,.9)*exp(-r*3.2)*.16)
        *(.16+.84*smoothstep(90.,700.,far))`,
  });
  const jets = addJets(group);

  const flow = v3();
  let share = start % 1;
  let since = 0;
  const settle = () => {
    way.at(share, position);
    way.along(share, velocity).multiplyScalar(SPEED);
    away.copy(position).sub(shared.uSunP.value).normalize();
    // side: against the direction of travel, at right angles to the tail
    side.copy(velocity).negate().addScaledVector(away, velocity.dot(away)).normalize();
    up.crossVectors(away, side);
    gasAxis.copy(away).multiplyScalar(GAS);
    dustAxis.copy(away).multiplyScalar(DUST);
    gas.drift.copy(away).multiplyScalar(320);
    dust.drift.copy(away).multiplyScalar(90);
    for (const { axis, lean } of jets)
      axis.copy(away).multiplyScalar(lean.x).addScaledVector(side, lean.y).addScaledVector(up, lean.z).normalize();
  };
  settle();
  return {
    group,
    position,
    grainsWithin: GAS, // to the end of its tails
    /** events: 'ride' when you come into a tail */
    update(dt, eye, player, tell) {
      share = (share + (SPEED * scale * dt) / way.whole) % 1;
      settle();
      since += dt;
      const inTail = player && max(gas.at(player.position).depth, dust.at(player.position).depth) > 0.3;
      if (inTail && since > QUIET) tell?.('ride');
      if (inTail) since = 0;
    },
    current(p, out) {
      const blue = gas.at(p).depth;
      const pale = dust.at(p);
      const depth = max(blue, pale.depth);
      if (depth > 0) {
        out.addScaledVector(velocity, min(1, depth * 2)).addScaledVector(away, 28 * blue);
        if (pale.depth > blue) out.addScaledVector(dust.along(pale.t, flow), 24 * pale.depth);
      }
      return keepOut(p, SOLID, out);
    },
    room: (p) => 570 + max(0, min(p.length() - 700, gas.at(p).distance, dust.at(p).distance)),
    dispose: () => disposeGroup(group),
  };
}
