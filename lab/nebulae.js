// experiment
import { camera, canvas, done, options, shared, THREE } from './kit.js';
import { createSky, prepareSky } from '../src/world/sky.js';
import { createSlicedSun, setLight } from '../src/world/sun.js';
import { drawPicture, dressPicture, resizePictures } from '../src/render/post.js';
import { scene } from '../src/render/stage.js';
import { VOYAGES } from '../src/data/voyages.js';
import { v3 } from '../src/core/math.js';
import { NEBULAE, nebula } from '../src/data/nebulae.js';
const voyage = VOYAGES.cetus;
const [width, height] = [innerWidth, innerHeight];
const scale = +(options.scale ?? 0.42), steps = +(options.steps ?? 20);
resizePictures({ width, height, outWidth: width, outHeight: height, samples: 0, gasScale: scale, steps });
dressPicture({ smooth: true, glow: 1, shafts: false, film: true, brightness: 1 });
setLight({ position: voyage.sun.position, light: voyage.sun.light, tint: v3(1, 1, 1), haze: voyage.sky.haze });
if (!options.black) {
  await prepareSky();
  createSky(voyage.sky, scene);
  createSlicedSun(voyage.sun, scene);
}
const R = 7500;
const position = v3(+(options.x ?? 0), 0, 0);
const sunny = +(options.sunny ?? 0.6);
const t0 = performance.now();
for (const name of (options.of ?? Object.keys(NEBULAE).join()).split(',')) {
  const cloud = nebula({ gas: name, id: name, name, position, radius: R / 3, ...(options.seed ? { look: { seed: options.seed.split('/').map(Number) } } : {}) });
  const away = v3().subVectors(cloud.position, voyage.sun.position).setY(0).normalize().applyAxisAngle(v3(0, 1, 0), sunny);
  away.y = +(options.high ?? 0.1);
  away.normalize();
  const views = (options.views ?? 'far:4,close:1.25,inside:0.35').split(',').map((s) => s.split(':'));
  for (const [title, far] of views) {
    camera.position.copy(cloud.position).addScaledVector(away, cloud.radius * far);
    camera.up.set(0, 1, 0);
    camera.lookAt(cloud.position);
    if (options.turn) camera.rotateY(+options.turn);
    camera.fov = +(options.fov ?? 56);
    camera.near = 1;
    camera.far = 5e6;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    drawPicture({ clouds: [cloud], rush: 0, crisp: 0 });
    await window.saveShot(`${name}-${title}`, canvas.toDataURL('image/jpeg', 0.9));
  }
}
console.log('ms', Math.round(performance.now() - t0), Math.round(shared.uT.value), THREE.REVISION);
done();
