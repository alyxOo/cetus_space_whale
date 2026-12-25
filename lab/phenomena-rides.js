// The real flight passes through the landmarks: prints how long it takes and how the current pushes, and takes pictures on the way if you like.
// The swimmer starts at the rim of a landmark and heads for the far rim, or along the way of a stream.
// usage: node test/lab.mjs lab/phenomena-rides.js 640 360 id=miraTail shots=4 every=5 (seconds between the pictures) fast=1 voyage=cetus
// Without an id: all of them, slow and fast, and no pictures
import { Quaternion } from 'three';
import { camera, done, options, shared, snap, THREE } from './kit.js';
import { drawWorlds, paintSky, setUp } from './phenomena-kit.js';
import { add, createMaterial } from '../src/render/material.js';
import { createFlight } from '../src/play/flight.js';
import { SPECIES } from '../src/data/species.js';
import { v3 } from '../src/core/math.js';

const { world, phenomena } = setUp();
const shots = +(options.shots ?? 0);
const DT = 1 / 60;

const spec = SPECIES.humpback;
const animal = {
  species: 'humpback',
  spec,
  length: spec.length,
  girth: spec.length * 0.12,
  position: v3(),
  heading: new Quaternion(),
  forward: v3(0, 0, 1),
  up: v3(0, 1, 0),
  right: v3(-1, 0, 0),
  voice: 0,
  axes() {
    animal.forward.set(0, 0, 1).applyQuaternion(animal.heading);
    animal.up.set(0, 1, 0).applyQuaternion(animal.heading);
    animal.right.set(-1, 0, 0).applyQuaternion(animal.heading);
  },
};
// something as large as a whale, to see how large the rest is
const body = add(
  new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16).scale(1.6, 1.4, spec.length / 2),
    createMaterial({
      vs: 'varying vec3 vN,vW;void main(){vN=mat3(modelMatrix)*normal;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fs: 'varying vec3 vN,vW;void main(){vec3 n=normalize(vN),s=normalize(uSunP-vW);SOLID(vec3(.10,.12,.18)*(uSunlight*max(dot(n,s),0.)+ambient(n,s)*6.));}',
    }),
  ),
);
const watch = () => {
  body.position.copy(animal.position);
  body.quaternion.copy(animal.heading);
  camera.position.copy(animal.position).addScaledVector(animal.forward, -24).addScaledVector(animal.up, 7).addScaledVector(animal.right, 7);
  camera.up.copy(animal.up);
  camera.lookAt(v3().copy(animal.position).addScaledVector(animal.forward, 60));
  camera.fov = 56;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
};

const quiet = new Proxy({}, { get: () => () => {} });
const STREAMS = { miraTail: 0, solarWind: 60, ioTorus: 60 }; // how many seconds to follow them. 0: to their end
/** where a landmark is entered, where to head for from there, and when that is over */
function route(item) {
  if (item.kind in STREAMS) {
    // with the current, starting where the stream does
    const from = item.kind === 'solarWind' ? v3(30000, 0, 20000) : item.thing.group.position;
    phenomena.update(1e-3, from, null);
    const flow = v3();
    const start = item.position.clone();
    const lasts = STREAMS[item.kind] || Infinity;
    let alone = 0;
    const aim = (p) => {
      phenomena.current(p, flow.set(0, 0, 0));
      if (flow.length() < 60) alone += DT;
      return p.clone().add(flow);
    };
    return { start, aim, there: (p, seconds) => alone > 0.2 || seconds > lasts };
  }
  const way = v3(0.62, 0.21, 0.75).normalize();
  const start = item.position.clone().addScaledVector(way, -item.radius);
  const end = item.position.clone().addScaledVector(way, item.radius * 1.02);
  return { start, aim: () => end, there: (p) => p.distanceTo(end) < item.radius * 0.25 };
}

if (shots) {
  paintSky();
  drawWorlds(world);
}
for (const item of phenomena.list) {
  if (item.kind === 'meteors' || (options.id && item.id !== options.id)) continue;
  for (const fast of options.id ? [options.fast === '1'] : [false, true]) {
    phenomena.update(1e-3, v3(-60000, 10, 90000), null);
    const flight = createFlight({ world, phenomena, on: quiet });
    flight.take(animal);
    const { start, aim, there } = route(item);
    flight.put(start, aim(start).clone());
    flight.speed = 200;
    let seconds = 0;
    let taken = 0;
    let top = 0;
    let nearest = Infinity;
    const every = +(options.every ?? 5);
    for (; seconds < 150 && !there(animal.position, seconds); seconds += DT) {
      if (shots && seconds >= taken * every) {
        watch();
        phenomena.update(1e-4, camera.position, animal);
        await snap(`${item.id}-${taken}`);
        if (++taken >= shots) break;
      }
      shared.uT.value += DT;
      watch();
      phenomena.update(DT, camera.position, animal);
      flight.step(DT, { ...flight.toward(v3().subVectors(aim(animal.position), animal.position).normalize()), fast });
      top = Math.max(top, flight.velocity.length());
      nearest = Math.min(nearest, animal.position.distanceTo(item.position));
    }
    const far = animal.position.distanceTo(start);
    console.log(
      `${item.id.padEnd(14)} ${fast ? 'fast' : 'slow'}, radius ${Math.round(item.radius)}: ${Math.round(far)} units in ${seconds.toFixed(1)} s, own speed ${Math.round(flight.speed)}, fastest ${Math.round(top)}, nearest to the middle ${Math.round(nearest)}`,
    );
  }
}
done();
