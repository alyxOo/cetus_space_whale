// The whale in the sky over Cetus as the story shows her: alive, turned to stone, and dark. Seen from where the camera of the story is.
// usage: node test/lab.mjs lab/whale.js 960 540 scenes=alive,stone,dark
import { camera, canvas, done, options, shared } from './kit.js';
import { VOYAGES } from '../src/data/voyages.js';
import { v3 } from '../src/core/math.js';
import { createStage } from '../src/play/camera/stage.js';
import { drawPicture, dressPicture, resizePictures } from '../src/render/post.js';
import { scene } from '../src/render/stage.js';
import { createConstellation } from '../src/world/constellation.js';
import { createSky, prepareSky } from '../src/world/sky.js';
import { createSlicedSun, setLight } from '../src/world/sun.js';

const { sky, sun, bodies } = VOYAGES.cetus;
const [width, height] = [innerWidth, innerHeight];
resizePictures({ width, height, outWidth: width, outHeight: height, samples: 4, gasScale: 0.5, steps: 24 });
dressPicture({ smooth: true, glow: 1, shafts: false, film: true, brightness: 1 });
setLight({ position: sun.position, light: sun.light, tint: v3(1, 1, 1), haze: sky.haze });
await prepareSky();
createSky(sky, scene);
createSlicedSun(sun, scene);
const world = { voyage: { id: 'cetus' }, bodies: bodies.map(({ at, radius }) => ({ position: at, radius })), sun };
const constellation = createConstellation(world);
const rig = { world, flight: null, camera, screen: { width, height } };
createStage(/** @type {any} */ (rig)).finale(true);
Object.assign(camera, { near: 20, far: 5e6 });
camera.updateProjectionMatrix();
camera.updateMatrixWorld();
shared.uT.value = 40;
for (const name of (options.scenes ?? 'alive,stone,dark').split(',')) {
  constellation.tell(name, name === 'alive');
  for (let i = 0; i < 90; i++) {
    shared.uT.value += 1 / 15;
    constellation.update(1 / 15);
  }
  drawPicture({ clouds: [], rush: 0, crisp: 0 });
  await window.saveShot(name, canvas.toDataURL('image/jpeg', 0.92));
}
done();
