// What grows on a world, on its real ground. Options: world (an id from the voyages, thetaCeti), or ground (a recipe) with radius and seed.
// views (separated by commas): low, wide or above, over the first crop or the one whose number stands behind it, or close for a portrait, and then -night, -dusk,
// -asleep or -song with the seconds since it began, for example close2-night-song0.8. all: a portrait of each crop by day and by night.
// sun (degrees above the horizon, else 35), h (units above the ground), turn (degrees round the spot), away (close: how many times its height), spot (another
// place, a number), count=1 (what is drawn), hills=0.2 (gentle hills, so high above the shore, instead of the real ground), plain=1 (without glow)
import { camera, done, draw, look, marks, options, renderer, scene, shared, THREE, waves } from './kit.js';
import { canvas } from '../src/render/stage.js';
import { max, v3 } from '../src/core/math.js';
import { createRandom } from '../src/core/random.js';
import { VOYAGES } from '../src/data/voyages.js';
import { add, createMaterial } from '../src/render/material.js';
import { dressPicture, drawPicture, resizePictures } from '../src/render/post.js';
import { createBody, fetchLooks } from '../src/world/bodies.js';
import { DOME } from '../src/world/bodies/dome.js';
import { RELIEF } from '../src/world/bodies/relief.js';
import { createGrowth } from '../src/world/growth.js';
import { NUMBERS } from '../src/world/growth/beds.js';
import { whatGrows } from '../src/world/growth/grounds.js';
import { createSky } from '../src/world/sky.js';
import { SURFACES } from '../src/world/surfaces.js';
import { SAMPLES } from './worlds-samples.js';

const has = (name, usual) => Number(options[name] ?? usual);
const known = [...VOYAGES.cetus.bodies, ...VOYAGES.solar.bodies].find(({ id }) => id === (options.world ?? 'thetaCeti'));
const { ground } = options;
const invented = { id: ground, name: ground, surface: ground, radius: has('radius', 3750), at: v3(40000, 9000, -30000), tilt: 9, lean: 5 };
const spec = ground ? { ...invented, ...SAMPLES[ground], seed: has('seed', SAMPLES[ground]?.seed) } : known;
const R = spec.radius;
if (options.hills)
  SURFACES[spec.surface].paint =
    `float rise(vec3 p){return .0035+.0045*gn(p*21.);}vec2 look(vec3 p,float h){return vec2(HIGH(${options.hills}+h*6.),.5+.5*gn(p*9.+4.));}`;
const began = performance.now();
const tell = (what) => console.log(what, ((performance.now() - began) / 1000).toFixed(1) + ' s');
createSky({}, scene);
shared.uT.value = 40;
const looks = await fetchLooks({ ...spec, clouds: null }); // clouds take long to paint, and nobody needs them here
const body = createBody(looks, { marks, waves, sunAt: shared.uSunP.value, parent: scene, awake: true });
await body.paint();
tell('world');
const growth = createGrowth({ bodies: [body], waves, parent: scene });
while (await growth.openNext());
tell('plants');
const crops = whatGrows(body);

// the floor of a sea as it will look from below, more or less, and water around it
const floor = createMaterial({
  uniforms: body.uniforms,
  defines: body.ice ? { SHELL: 1 } : { SEA: 1 },
  vs: `${DOME}${RELIEF}void main(){float gap;vec3 P=dome(gap);vec4 q=vec4(P*uR*(1.+solid(ground(P,gap).r)),1.);vP=P;vW=(modelMatrix*q).xyz;gl_Position=projectionMatrix*modelViewMatrix*q;}`,
  fs: `varying vec3 vP,vW;uniform vec3 uInk[6],uCtr;uniform float uR;void main(){vec3 q=vP*uR,N=normalize(vW-uCtr),L=normalize(uSunP-vW);float d=distance(vW,cameraPosition),g=VOL(q*.09).g*.6+VOL(q*.6).g*.4;
    vec3 c=mix(uInk[2],vec3(.5,.42,.34),.6)*(.35+.6*g)*(uSunlight*max(dot(N,L),0.)*.35+.10);vec3 water=mix(uInk[1],uInk[0],.35)*(.05+.5*max(dot(N,L),0.));SOLID(mix(water,c,exp(-d*.011)));}`,
});
const seabed = add(new THREE.Mesh(body.own.group.children[0].geometry, floor), 0, body.own.group);
const water = add(
  new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 24),
    createMaterial({
      uniforms: body.uniforms,
      side: THREE.BackSide,
      vs: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fs: 'varying vec3 vW;uniform vec3 uInk[6],uCtr;void main(){vec3 d=normalize(vW-cameraPosition),N=normalize(vW-uCtr),L=normalize(uSunP-vW);SOLID(mix(uInk[1],uInk[0],.35+.4*max(dot(d,N),0.))*(.05+.5*max(dot(N,L),0.)));}',
    }),
  ),
  0,
);

/** the sun, so many degrees above the horizon at a place */
function setSun(up, side, degrees) {
  const angle = (degrees * Math.PI) / 180;
  const toSun = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
  shared.uSunP.value.copy(body.position).addScaledVector(toSun, 5e6);
}
const eye = v3();
const heightOf = (p, wet) => (wet ? body.exactFloor(p) : max(body.deep && !body.ice ? 0 : -Infinity, body.exactGround(p)));
function standOn(p, h, wet) {
  const out = p.clone().sub(body.position).normalize();
  return out.multiplyScalar(R + heightOf(p, wet) + h).add(body.position);
}
function moveTo(p) {
  eye.copy(p);
  for (let i = 0; i < 2; i++) {
    body.update(0.001, eye, shared.uT.value);
    waves.update(0);
    if (!i) growth.finish(eye);
    growth.update(0.001, eye);
  }
}
/** which plants really stand there: the graphics card has the last word. Returns them as { root, size, crop, up }, the closest one first */
async function read(p) {
  const { beds, roots } = growth;
  const { width, height } = roots.target;
  const pixels = new Uint16Array(width * height * 4);
  await renderer.readRenderTargetPixelsAsync(roots.target, 0, 0, width, height, pixels);
  const list = [];
  for (const { first, count, crop } of beds.list)
    for (let id = first; id < first + count; id++) {
      const [whole, rest, grown] = [0, 1, 2].map((k) => THREE.DataUtils.fromHalfFloat(pixels[id * 4 + k]));
      if (grown < 0.5) continue;
      const [x, y, z, size] = beds.plants.subarray(id * NUMBERS);
      const up = v3(x, y, z).applyQuaternion(body.own.group.quaternion);
      const root = up
        .clone()
        .multiplyScalar(R + whole + rest)
        .add(body.position);
      list.push({ root, size: size * grown, crop, up, far: root.distanceTo(p) });
    }
  return list.sort((a, b) => a.far - b.far);
}
/** a place where a crop grows */
const spots = new Map();
async function findSpot(crop) {
  if (spots.has(crop)) return spots.get(crop);
  const random = createRandom(has('spot', 3) + crop);
  const { wet } = crops[crop].kind;
  let best = null;
  for (let i = 0; i < 60; i++) {
    // on Earth over a place that is known for it
    const d = random.ball().normalize();
    const spot = d.clone().multiplyScalar(R).add(body.position);
    const height = wet ? body.floor(spot) : body.ground(spot);
    if (body.deep && !body.ice && (wet ? height > -18 : height <= 0.5)) continue;
    moveTo(
      d
        .clone()
        .multiplyScalar(R + height + 14)
        .add(body.position),
    );
    const own = (await read(eye)).filter((plant) => plant.crop === crop && plant.far < 90);
    if (best && own.length <= best.many) continue;
    best = { many: own.length, up: own[0]?.up ?? d };
    if (own.length > 25) break;
  }
  const { up } = best;
  // paint what is around it finely
  const local = up.clone().applyQuaternion(body.own.group.quaternion.clone().invert());
  const faces = [0, 1, 2].flatMap((axis) =>
    Math.abs(local.getComponent(axis)) > 0.5 ? [axis * 2 + (local.getComponent(axis) < 0 ? 1 : 0)] : [],
  );
  if (options.sharp !== '0' && !spots.size) await body.finish(faces);
  spots.set(crop, up);
  console.log(`crop ${crop}: ${best.many} around the spot`);
  return up;
}

resizePictures({
  width: innerWidth,
  height: innerHeight,
  outWidth: innerWidth,
  outHeight: innerHeight,
  samples: 4,
  gasScale: 0.3,
  steps: 8,
});
dressPicture({ smooth: true, glow: 1, shafts: true, film: true, brightness: 1 });
async function see(name, from, at, { up, fov = 56 }) {
  look(from.toArray(), at.toArray(), fov, up.toArray());
  camera.near = 0.3;
  camera.updateProjectionMatrix();
  const isUnder = body.deep > 0 && from.distanceTo(body.position) < R;
  shared.uUnder.value = 0; // here nobody but these two knows how to draw a sea from inside
  moveTo(from);
  seabed.geometry = body.own.group.children[0].geometry;
  seabed.visible = water.visible = isUnder;
  body.own.group.children[0].visible = !isUnder;
  water.position.copy(from);
  renderer.info.autoReset = false;
  renderer.info.reset();
  if (options.plain) draw();
  else drawPicture({ clouds: [], rush: 0, crisp: 0 });
  if (options.count) {
    const shown = [];
    scene.traverse(
      (o) =>
        o.visible &&
        o.geometry?.instanceCount &&
        o.geometry.getAttribute('aK') &&
        shown.push([o.geometry.instanceCount, o.geometry.attributes.position.count]),
    );
    const all = shown.reduce((sum, [n, corners]) => sum + n * corners, 0);
    console.log(`${name}: ${shown.map(([n, corners]) => `${n} x ${corners}`).join(', ')}, ${all} corners`);
  }
  await window.saveShot(`${spec.id}-${name}`, canvas.toDataURL('image/jpeg', 0.92));
}
const wanted = (options.views ?? 'low,wide,close0')
  .split(',')
  .flatMap((view) => (view === 'all' ? crops.flatMap((_, i) => [`close${i}`, `close${i}-night`]) : [view]));
for (const view of wanted) {
  const [what, ...how] = view.split('-');
  const [, name, number = '0'] = /([a-z]+)(\d*)/.exec(what);
  const crop = Number(number || 0);
  const { wet } = crops[crop].kind;
  const song = how.find((word) => word.startsWith('song'));
  const up = await findSpot(crop);
  const spot = up.clone().multiplyScalar(R).add(body.position);
  const side = v3()
    .crossVectors(up, v3(0.2, 1, 0.1))
    .normalize();
  const ahead = side.clone().applyAxisAngle(up, (has('turn', 60) * Math.PI) / 180);
  body.wake = how.includes('asleep') ? 0 : 1;
  setSun(up, side, how.includes('night') ? -40 : how.includes('dusk') ? 4 : has('sun', 35));
  waves.update(100);
  if (song) {
    waves.send(standOn(spot, 0, wet), { strength: 1, reach: 700, speed: 190 });
    waves.update(Number(song.slice(4)));
  }
  const over = (h, far, high) => [standOn(spot, h, wet), standOn(spot.clone().addScaledVector(ahead, far), high, wet)];
  if (name === 'wide') await see(view, ...over(has('h', wet ? 24 : 45), 260, 0), { up });
  if (name === 'low') await see(view, ...over(has('h', wet ? 6 : 14), 120, wet ? 3 : 12), { up });
  if (name === 'above') await see(view, ...over(has('h', 230), 150, 0), { up });
  if (name === 'close') {
    moveTo(standOn(spot, 10, wet));
    const plant = (await read(eye)).find((one) => one.crop === crop);
    if (!plant) {
      console.log(view, 'nothing grows there');
      continue;
    }
    const { root, size } = plant;
    const [low, high] = [0.12, 0.5];
    const to = root.clone().addScaledVector(plant.up, size * has('high', high));
    const from = to
      .clone()
      .addScaledVector(ahead, size * has('away', 1.35))
      .addScaledVector(plant.up, size * has('h', low));
    await see(view, from, to, { up: plant.up, fov: 50 });
  }
  tell(view);
}
done();
