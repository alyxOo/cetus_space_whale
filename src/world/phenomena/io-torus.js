// Io's volcanoes feed a glowing ring of plasma that runs around Jupiter together with it.
import { hypot, max, smoothstep, TAU, v3 } from '../../core/math.js';
import { byTier } from '../../render/stage.js';
import { createGrains } from './parts/grains.js';
import { createGroup, disposeGroup } from './parts/space.js';
import { createTube } from './parts/streams.js';

const FLOW = 150; // units a second
const THICK = 0.115; // how far the ring reaches around its middle, as a share of its radius

/** near: id of the planet, moon: id of the one that feeds the ring */
export function ioTorus({ near, moon, scale }, { random, world }) {
  const planet = world.bodies.find((body) => body.id === near);
  const io = v3().subVectors(world.bodies.find((body) => body.id === moon).position, planet.position);
  const axis = planet.axis.clone().normalize();
  // the ring lies in the plane that holds Io and is as close to the equator as can be
  axis.addScaledVector(io, -axis.dot(io) / io.lengthSq()).normalize();
  const RADIUS = io.length() / scale;
  const TUBE = RADIUS * THICK;
  const group = createGroup(planet.position, scale);
  group.quaternion.setFromUnitVectors(v3(0, 1, 0), axis);
  const whole = RADIUS * TAU;
  createTube({
    parent: group,
    whole,
    long: whole / 4,
    flow: -FLOW,
    path: `
      vec3 middle(float t){return vec3(cos(t*6.283185),0.,sin(t*6.283185))*${RADIUS.toFixed(1)};}
      float wide(float t){return ${(TUBE * 1.25).toFixed(1)};}`,
    colour: 'vec4 tone(float t){return vec4(mix(vec3(1.,.36,.12),vec3(1.,.12,.36),.5+.5*sin(t*18.85+uT*.05)),.42);}',
  });
  const drift = v3();
  createGrains(byTier(200, 380, 600), random, {
    parent: group,
    box: 640,
    size: 0.9,
    drawn: 22,
    drift,
    inside: `float inside(vec3 p){return 1.-smoothstep(.35,1.,length(vec2(length(p.xz)-${RADIUS.toFixed(1)},p.y))/${TUBE.toFixed(1)});}`,
    colour: 'vec3 grain(float h){return h<.6?vec3(1.,.66,.2):vec3(1.,.2,.5);}',
  });
  const position = planet.position.clone().add(io);
  /** the plasma runs round the planet */
  const flow = (p, out) => out.set(p.z, 0, -p.x).divideScalar(max(1, hypot(p.x, p.z)));
  /** from p to the middle of the ring */
  const away = (p) => hypot(hypot(p.x, p.z) - RADIUS, p.y);
  return {
    group,
    position,
    update(dt, eye) {
      flow(eye, drift).multiplyScalar(FLOW * 0.4);
      const r = hypot(eye.x, eye.z);
      if (r > 1)
        group.localToWorld(
          position
            .copy(eye)
            .setY(0)
            .multiplyScalar(RADIUS / r),
        );
    },
    current: (p, out) => flow(p, out).multiplyScalar(FLOW * (1 - smoothstep(0.4, 1.05, away(p) / TUBE))),
    room: (p) => 420 + max(0, away(p) - TUBE),
    dispose: () => disposeGroup(group),
  };
}
