// An animal rams the ice of a world and breaks through. options: those of lab/touch-kit.js, and
// height=70 (units above the ice from which it comes down, for a humpback)  after=0.12,0.5,1.4,4,30,90,108,130 (seconds after the blow)
// views=over,rim (for each of those times)  stays=1 (it does not swim on into the hole but away from it, so that nothing stands in the way)  night=1
import { camera, done, options } from './kit.js';
import { animal, body, flight, letNightFall, saveView, size, swim, tell, world } from './touch-kit.js';
import { v3 } from '../src/core/math.js';

const { height = 70, after = '0.12,0.5,1.4,4,30', views = 'over', wide } = options;
const out = v3();
const upward = () => out.copy(animal.position).sub(body.position).normalize();

/** up, and then down onto it as steeply as it can */
await swim(2.4, () => ({ x: 0, y: animal.forward.dot(upward()) < 0.6 ? 1 : 0, fast: true }));
await swim(8, () => ({ x: 0, y: world.exactAltitude(animal.position, body) > height * size ? 0 : 0.2, fast: true }));
tell(`${world.exactAltitude(animal.position, body).toFixed(0)} units above the ice, ${flight.speed.toFixed(0)} units a second`);
const hole = body.ice.holes[0];
if (wide) body.ice.open(upward(), Number(wide));
else
  for (let i = 0; i < 90 && !hole.wide; i++)
    await swim(0.2, () => (hole.wide ? {} : { ...flight.toward(upward().multiplyScalar(-1)), fast: true }));
tell(
  `hole ${hole.wide.toFixed(1)} units wide, water at ${hole.level.toFixed(1)}, rim at ${hole.rim.toFixed(1)}, hit ${flight.touch.hit.toFixed(0)}`,
);
if (options.night) letNightFall();

const middle = v3();
const side = v3();
const ahead = v3();
const PLACES = {
  // in radii of the hole: to the side, up, toward the sun, and where the camera looks
  over: [
    [0.4, 1.5, -2.2],
    [0, -0.1, 0],
  ],
  rim: [
    [-1.5, 0.45, -0.7],
    [0.4, -0.35, 0.1],
  ],
  low: [
    [2.4, 0.5, 0.6],
    [0, -0.1, 0],
  ],
  down: [
    [0.05, 2.6, -0.2],
    [0, 0, 0],
  ],
  far: [
    [4, 3, -6],
    [0, 0, 0],
  ],
};
async function shoot(shot, when) {
  body.own.outward(middle.copy(hole.at)).normalize();
  const up = middle.clone();
  middle.multiplyScalar(body.radius + hole.rim).add(body.position);
  ahead.copy(world.sunAt).sub(middle).addScaledVector(up, -world.sunAt.clone().sub(middle).dot(up)).normalize();
  side.crossVectors(ahead, up);
  const [from, to] = PLACES[shot];
  const spot = ([x, y, z], p) =>
    p
      .copy(middle)
      .addScaledVector(side, x * hole.full)
      .addScaledVector(up, y * hole.full)
      .addScaledVector(ahead, z * hole.full);
  spot(from, camera.position);
  const low = world.altitude(camera.position, body);
  if (low < 1.5 * size) camera.position.addScaledVector(up, 1.5 * size - low);
  camera.up.copy(up);
  camera.lookAt(spot(to, v3()));
  camera.fov = 55;
  await saveView(`${shot}-${when}`);
}
let passed = 0;
for (const when of after.split(',')) {
  const seconds = Number(when) - passed;
  // it swims away along the ice, so that the hole can be seen
  if (seconds > 0) await swim(Math.min(seconds, 3), { x: 0, y: options.stays ? 1 : 0 });
  for (let t = 3; t < seconds; t += 0.05) body.ice.update(0.05);
  passed = Number(when);
  for (const shot of views.split(',')) await shoot(shot, when);
  tell(`${when} s: ${hole.wide.toFixed(1)} units wide, water at ${hole.level.toFixed(1)}`);
}
done();
