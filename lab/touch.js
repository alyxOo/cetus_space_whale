// An animal that lies on the ground of a world and slides along. options: those of lab/touch-kit.js, and
// seconds=6 (on the ground)  roll=1 (it rolls over all the time)  fast=1  turn=0.2 (how far it steers to the side)  free=1 (it does not come down)
// night=1 (the same once more by night)
// views=chase,side,front,trail,close,above,belly  each=0.4 (seconds from one picture to the next)
import { done, options, renderer } from './kit.js';
import { animal, body, flight, letNightFall, shoot, swim, tell, world } from './touch-kit.js';
import { v3 } from '../src/core/math.js';

const { seconds = 6, each = 0.4, turn = 0, views = 'chase,side' } = options;
const stick = { x: Number(turn), y: -1, fast: !!options.fast };
await swim(0.6, {});
await swim(options.free ? 1.5 : Number(seconds) + 1.6, options.free ? {} : stick);
const out = v3().copy(animal.position).sub(body.position).normalize();
const height = world.exactAltitude(animal.position, body).toFixed(2);
const { touch, speed } = flight;
tell(
  `touch ${touch.strength.toFixed(2)} of ${touch.stuff}, ${speed.toFixed(0)} units a second, middle ${height} above the ground, slope ${animal.forward.dot(out).toFixed(2)}`,
);
renderer.info.autoReset = false;
for (const shot of views.split(',')) {
  await shoot(shot);
  await swim(Number(each), stick);
}
if (options.night) {
  letNightFall();
  for (const shot of views.split(',')) {
    await swim(Number(each), stick);
    await shoot(shot, 'night-');
  }
}
done();
