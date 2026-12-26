// Clouds of gas behind a black hole and behind the mouths of a wormhole, and clouds before them, in the whole picture of the game.
// Prints how much such a cloud changes the dark ball: not at all if it lies behind it, about as much as everything around it if it lies before it.
// usage: node test/lab.mjs lab/phenomena-behind.js 640 360 voyage=cetus far=5,16. Another sky: voyage=endless seed=9. far: how many radii of the ball the eye is away
import { camera, canvas, done, options, shared } from './kit.js';
import { aim, drawWorlds, paintSky, setUp } from './phenomena-kit.js';
import { drawPicture, dressPicture, resizePictures } from '../src/render/post.js';
import { v3 } from '../src/core/math.js';

const { voyage, world, phenomena } = setUp();
paintSky();
drawWorlds(world);
const [width, height] = [innerWidth, innerHeight];
resizePictures({ width, height, outWidth: width, outHeight: height, samples: 4, gasScale: 0.5, steps: 26 });
// without its glow, or a bright cloud beside the ball would change it a little as well
dressPicture({ smooth: true, glow: 0, shafts: false, film: false, brightness: 1 });

/** name, place and radius of everything that nobody can see through */
const balls = phenomena.list.flatMap(({ id, kind, position, scale, thing }) => {
  if (kind === 'galaxy') return [{ name: id, at: position.clone(), radius: 240 * scale }]; // the shadow of the hole
  if (kind !== 'wormhole') return [];
  return thing.group.children.map((mouth, i) => ({ name: id + ['', '-exit'][i], at: mouth.getWorldPosition(v3()), radius: 330 * scale }));
});

const copy = document.createElement('canvas');
Object.assign(copy, { width, height });
const pen = copy.getContext('2d', { willReadFrequently: true });
function look(clouds) {
  drawPicture({ clouds, blackHole: phenomena.blackHole, rush: 0, crisp: 0 });
  pen.drawImage(canvas, 0, 0);
  return pen.getImageData(0, 0, width, height).data;
}
/** how far two pictures differ on average, 0 to 255, between two circles around the middle, in pixels */
function difference(a, b, from, to) {
  let sum = 0;
  let count = 0;
  for (let i = 0; i < a.length; i += 4) {
    const r = Math.hypot(((i / 4) % width) - width / 2, Math.floor(i / 4 / width) - height / 2);
    if (r < from || r > to) continue;
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    count += 3;
  }
  return (sum / count).toFixed(1);
}

const player = { position: camera.position, forward: v3(0, 0, 1), voice: 0 };
for (const { name, at, radius } of balls) {
  // the cloud that looks largest from there
  const [cloud] = [...voyage.clouds].sort((a, b) => b.radius / b.position.distanceTo(at) - a.radius / a.position.distanceTo(at));
  const way = cloud.position.clone().sub(at).normalize();
  const views = (options.far ?? '5,16')
    .split(',')
    .map((far) => ({ title: `behind-${far}`, eye: at.clone().addScaledVector(way, -far * radius) }));
  views.push({ title: 'before', eye: cloud.position.clone() });
  for (const { title, eye } of views) {
    const size = radius / eye.distanceTo(at);
    const fov = Math.min(56, (8 * size * 180) / Math.PI);
    for (let t = 0; t < 2; t += 0.1) {
      shared.uT.value += 0.1;
      aim(eye, at, fov);
      phenomena.update(0.1, camera.position, player);
    }
    const without = look([]);
    const withClouds = look(voyage.clouds);
    await window.saveShot(`${name}-${title}`, copy.toDataURL('image/jpeg', 0.92));
    const pixels = ((size / Math.tan((fov * Math.PI) / 360)) * height) / 2;
    const [inside, around] = [
      difference(without, withClouds, 0, pixels * 0.9),
      difference(without, withClouds, pixels * 1.2, pixels * 2.4),
    ];
    console.log(`${name}, a cloud ${title}: it changes the ball by ${inside} of 255, everything around it by ${around}`);
  }
}
done();
