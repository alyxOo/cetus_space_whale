// For the scenes lab/phenomena*.js: the landmarks of a real voyage at their real places, with plain balls instead of the worlds.
import { camera, options, shared, THREE } from './kit.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { add, createMaterial } from '../src/render/material.js';
import { paintCube } from '../src/render/bake.js';
import { createPhenomena } from '../src/world/phenomena.js';
import { UP, v3 } from '../src/core/math.js';

/** a sky with some gas and stars */
export function paintSky() {
  shared.uSky.value = paintCube(
    256,
    'vec4 paint(vec3 d){float n=.5+.6*fb(d*2.+3.,6);vec3 c=mix(vec3(.02,.012,.12),vec3(.42,.03,.2),smoothstep(.3,.8,n))*smoothstep(.45,.9,n)*.8;return vec4(sqrt(c),1.);}',
    { uniforms: { uSeed: { value: v3() } } },
  ).texture;
  add(
    new THREE.Mesh(
      new THREE.SphereGeometry(100, 32, 24),
      createMaterial({
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
        vs: 'varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww;}',
        fs: 'varying vec3 vD;uniform samplerCube uSky;void main(){vec3 d=normalize(vD),t=textureCube(uSky,d).rgb;vec3 g=d*140.,i=floor(g),f=g-i-.5;gl_FragColor=vec4(glow(d,normalize(uSunP-cameraPosition))+t*t+step(.995,h21(i.xy+i.z*17.31))*exp(-dot(f,f)*50.),500.);}',
      }),
    ),
    -100,
  );
}

const turn = (spec) =>
  new THREE.Quaternion().setFromEuler(
    new THREE.Euler(THREE.MathUtils.degToRad(spec.tilt ?? 14), 0, THREE.MathUtils.degToRad(spec.lean ?? 8)),
  );
/** what a landmark asks of the world around it */
export function standIns(voyage) {
  const bodies = voyage.bodies.map((spec) => {
    const axis = UP.clone().applyQuaternion(turn(spec));
    const ring = spec.ring && { inner: spec.ring.inner * spec.radius, outer: spec.ring.outer * spec.radius, axis };
    return {
      id: spec.id,
      name: spec.name,
      kind: spec.kind ?? 'planet',
      position: spec.at,
      radius: spec.radius,
      highest: 0,
      axis,
      ring,
      wake: 1,
    };
  });
  const altitude = (p, body) => p.distanceTo(body.position) - body.radius;
  const nearest = (p) => bodies.reduce((best, body) => (altitude(p, body) < altitude(p, best) ? body : best));
  return {
    voyage,
    bodies,
    clouds: [],
    sun: voyage.sun,
    altitude,
    exactAltitude: altitude,
    exactRoom: altitude,
    clearance: altitude,
    headroom: () => Infinity,
    sunk: () => -Infinity,
    nearest,
    room: (p) => Math.min(60000, altitude(p, nearest(p))),
    gasAt: () => 0,
    echo: () => [],
  };
}
/** the worlds as plain balls */
export function drawWorlds({ bodies }) {
  for (const { position, radius, kind } of bodies) {
    const colour = kind === 'star' ? 'vec3(4.,1.6,.6)' : 'vec3(.16,.13,.14)*(uSunlight*max(dot(normalize(vN),normalize(uSunP-vW)),0.)+.02)';
    const ball = add(
      new THREE.Mesh(
        new THREE.SphereGeometry(radius, 96, 64),
        createMaterial({
          vs: 'varying vec3 vW,vN;void main(){vN=normal;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fs: `varying vec3 vW,vN;void main(){SOLID(${colour});}`,
        }),
      ),
    );
    ball.position.copy(position);
  }
}

/** a whole voyage. option voyage: cetus, solar or endless, and that with a seed */
export function setUp() {
  const voyage = options.voyage === 'endless' ? createEndless(+(options.seed ?? 1)) : VOYAGES[options.voyage ?? 'cetus'];
  shared.uSunP.value.copy(voyage.sun.position);
  shared.uSunlight.value.copy(voyage.sun.light);
  const world = standIns(voyage);
  return { voyage, world, phenomena: createPhenomena(voyage, world) };
}
export function aim(position, target, fov = 56) {
  camera.position.copy(position);
  camera.lookAt(target);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
