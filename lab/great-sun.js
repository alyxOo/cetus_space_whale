// The great sun behind Cetus from where you come, from close by, right before its wall and from inside, once quiet and once while somebody sings to it.
// usage: node test/lab.mjs lab/great-sun.js 960 540 views=afar:2.6,close:1.3,wall:1.02,gap:1.001,inside:0.9,middle:0 y=0.02 voice=0
// views: how many radii the eye is from its middle. y: how high above the middle it looks, in radii
import { camera, canvas, done, options, shared } from './kit.js';
import { VOYAGES } from '../src/data/voyages.js';
import { v3 } from '../src/core/math.js';
import { drawPicture, dressPicture, resizePictures } from '../src/render/post.js';
import { scene } from '../src/render/stage.js';
import { createSky, prepareSky } from '../src/world/sky.js';
import { createSlicedSun, setLight } from '../src/world/sun.js';
import { greatSun } from '../src/world/phenomena/great-sun.js';

const { sky, sun } = VOYAGES.cetus;
const [width, height] = [innerWidth, innerHeight];
resizePictures({ width, height, outWidth: width, outHeight: height, samples: 4, gasScale: 0.5, steps: 24 });
dressPicture({ smooth: true, glow: 1, shafts: false, film: true, brightness: 1 });
setLight({ position: sun.position, light: sun.light, tint: v3(1, 1, 1), haze: sky.haze });
await prepareSky();
createSky(sky, scene);
const slicedSun = createSlicedSun(sun, scene);
const landmark = greatSun(/** @type {any} */ ({ position: sun.position, radius: sun.radius }), { world: { slicedSun } });
const away = v3().copy(sun.position).negate().normalize();
const views = (options.views ?? 'afar:2.6,close:1.3,wall:1.03,gap:1.002,inside:0.93,middle:0').split(',').map((view) => view.split(':'));
const y = Number(options.y ?? 0.02);
for (const [name, far] of views) {
  camera.position.copy(sun.position).addScaledVector(away, sun.radius * far);
  camera.position.y += y * sun.radius;
  camera.up.set(0, 1, 0);
  const isBack = options.back && Number(far) < 1;
  camera.lookAt(isBack ? v3() : v3().copy(sun.position).addScaledVector(away, -sun.radius).setY(camera.position.y));
  Object.assign(camera, { fov: 60, near: 20, far: 5e6 });
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const eye = v3().subVectors(camera.position, sun.position);
  for (let i = 0; i < 40; i++) {
    shared.uT.value += 1 / 15;
    landmark.update(1 / 15, eye, { position: eye, forward: v3().copy(away).negate(), voice: Number(options.voice ?? 0) }, () => {});
  }
  drawPicture({ clouds: [], rush: 0, crisp: 0 });
  await window.saveShot(name, canvas.toDataURL('image/jpeg', 0.92));
}
done();
