// Through a loop of fire and out into space, as you see it while you steer. at=sun voyage=solar, at=mira or at=uvCeti, and the other options of lab/touch-kit.js
// loop=0 (which one)  far=0.09 (radii before it, where it begins)  aside=0.03 (radii beside the middle of its opening)  times=-0.6,0.1,0.4,0.8,1.3,2,3 (seconds after
// it has snapped)
import { done, options } from './kit.js';
import { animal, body, flight, shoot, swim, tell, view, world } from './touch-kit.js';
import { v3 } from '../src/core/math.js';

const { far = 0.09, aside = 0.03, times = '-0.6,0.1,0.4,0.8,1.3,2,3' } = options;
const loop = body.loops.list[Number(options.loop ?? 0)];
const through = body.loops.through(loop, v3());
const along = body.own.outward(v3().copy(loop.along));
const start = v3()
  .copy(loop.place)
  .addScaledVector(through, Number(far) * body.radius)
  .addScaledVector(along, Number(aside) * body.radius);
flight.put(start, v3().copy(start).sub(through));
view.jump();
let snapped = Infinity; // seconds until it does so. The first round only finds that out
let clock = 0;
const each = (step) => {
  clock += 1 / 60;
  if (flight.thrown.isOn && snapped === Infinity) snapped = clock;
  return step;
};
const ahead = () => ({ ...flight.toward(v3().copy(through).negate()), fast: true });
/** the sticks are the same in both rounds, so it snaps at the same time */
await swim(20, () => (snapped === Infinity ? ahead() : { x: 0, y: 0 }), each);
tell(
  `it snaps after ${snapped.toFixed(2)} s, and at the end it is ${(world.altitude(animal.position, body) / body.radius).toFixed(2)} radii up`,
);
while (!body.loops.isWhole(loop)) {
  body.loops.hear(loop.place, 1);
  await swim(1, { x: 0, y: 0 });
}
flight.put(start, v3().copy(start).sub(through));
view.jump();
const end = snapped;
[snapped, clock] = [Infinity, 0];
for (const time of times.split(',').map(Number)) {
  await swim(end + time - clock, () => (snapped === Infinity ? ahead() : { x: 0, y: 0 }), each);
  await shoot('chase', `${time} `);
}
done();
