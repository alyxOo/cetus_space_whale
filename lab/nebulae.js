// Every kind of nebula from far away, from close by and from inside, with the whole picture of the game around it.
// usage: node test/lab.mjs lab/nebulae.js 960 540 of=dark,web views=far:3.2,close:1.25,inside:0.35 side=0.6. views: how many radii the eye is away from the middle
// side: radians round it, 0 looks toward the sun and 3.1 away from it. clouds: low, mid, high or finest. seed=0.1/0.4/0.7 another one of the kind. id=skull one of
// the voyage. sheet=1: all of them on one picture. time=9: how long the pass takes, so many times each, at the size of the page
import { camera, canvas, done, options, renderer, shared } from './kit.js';
import { NEBULAE, nebula } from '../src/data/nebulae.js';
import { CLOUDS } from '../src/data/graphics.js';
import { VOYAGES } from '../src/data/voyages.js';
import { v3 } from '../src/core/math.js';
import { createPhenomena } from '../src/world/phenomena.js';
import { drawPicture, dressPicture, resizePictures } from '../src/render/post.js';
import { scene } from '../src/render/stage.js';
import { createSky, prepareSky } from '../src/world/sky.js';
import { createSlicedSun, setLight } from '../src/world/sun.js';
import { standIns } from './phenomena-kit.js';

const { sky, sun, clouds: real } = VOYAGES.cetus;
const [width, height] = [innerWidth, innerHeight];
const { scale, steps } = CLOUDS[options.clouds ?? 'mid'];
resizePictures({ width, height, outWidth: width, outHeight: height, samples: 0, gasScale: options.time ? 1 : scale, steps });
dressPicture({ smooth: true, glow: 1, shafts: false, film: true, brightness: 1 });
setLight({ position: sun.position, light: sun.light, tint: v3(1, 1, 1), haze: sky.haze });
await prepareSky();
createSky(sky, scene);
createSlicedSun(sun, scene);

const views = (options.views ?? 'far:3.2,close:1.25,inside:0.35').split(',').map((view) => view.split(':'));
const looks = options.seed ? { seed: options.seed.split('/').map(Number) } : {};
const invent = (gas) => nebula({ gas, id: gas, name: gas, position: v3(), radius: 2600, look: looks });
const list = options.id
  ? real.filter(({ id }) => options.id.split(',').includes(id))
  : (options.of ?? Object.keys(NEBULAE).join()).split(',').map(invent);
const sheet = document.createElement('canvas');
Object.assign(sheet, { width: width * views.length, height: height * list.length });
const pen = sheet.getContext('2d');
const gl = renderer.getContext();
const middle = (numbers) => numbers.sort((a, b) => a - b)[numbers.length >> 1].toFixed(0);

for (const [row, one] of list.entries()) {
  const voyage = { id: 'endless', seed: 1, bodies: [], clouds: [one], sun };
  const world = { ...standIns({ ...voyage, bodies: [{ id: 'far', name: 'far', at: v3(9e6, 0, 0), radius: 1, ink: [] }] }), clouds: [one] };
  const phenomena = createPhenomena({ ...voyage, id: 'lab' }, world);
  for (const item of phenomena.list) if (item.id !== one.id) item.thing.group.removeFromParent();
  const away = v3().subVectors(one.position, sun.position).setY(0).normalize();
  away
    .applyAxisAngle(v3(0, 1, 0), +(options.side ?? 0.6))
    .setY(+(options.high ?? 0.1))
    .normalize();
  for (const [column, [name, far]] of views.entries()) {
    camera.position.copy(one.position).addScaledVector(away, one.radius * far);
    camera.lookAt(one.position);
    Object.assign(camera, { fov: 56, near: 1, far: 5e6 });
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (let i = 0; i < 9; i++) phenomena.update(1 / 9, camera.position, null);
    shared.uT.value += 1;
    const draw = () => drawPicture({ clouds: [one], rush: 0, crisp: 0 });
    draw();
    if (options.time) {
      const times = Array.from({ length: +options.time }, () => {
        const began = performance.now();
        draw();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        return performance.now() - began;
      });
      console.log(one.id, name, middle(times), 'ms');
    }
    if (options.sheet) pen.drawImage(canvas, column * width, row * height);
    else await window.saveShot(`${one.id}-${name}`, canvas.toDataURL('image/jpeg', 0.92));
  }
  phenomena.dispose();
}
if (options.sheet) await window.saveShot('sheet', sheet.toDataURL('image/jpeg', 0.9));
done();
