// The first places of a school: a loose grid in the shape that it has, so that nobody touches anybody and nobody has to flee from anybody.
import { look, part } from '../../core/crowd.js';
import { abs, atan2, ceil, floor, pow, v3 } from '../../core/math.js';
import { STEP } from './habits.js';
import { hovers, inCloud } from './hover.js';
import { MIDDLE, straighten } from './stream.js';

const RESTING = ['tx', 'ty', 'tz', 'wx', 'wy', 'wz', 'sx', 'sy', 'sz', 'fx', 'fy', 'fz', 'fear']; // what is zero in the beginning
const way = v3();

/** Gives every fish a place around the middle of the school, and a heading */
export function settle(school) {
  const { crowd, spec, centre } = school;
  school.base.copy(centre);
  school.last.copy(centre);
  school.looked = false;
  straighten(school);
  const water = waterOf(school);
  const spots = spotsIn(water, school);
  for (let i = 0; i < crowd.n; i++) seat(school, i, takeOne(spots, i, school.random), water.turns);
  for (const name of RESTING) crowd[name].fill(0);
  look(crowd, spec, STEP);
  part(crowd, spec, STEP, 20);
}

/** The water that a school fills. half: half a box around it, inside: is a place in it?, turns: true for a ring in which everybody swims round */
function waterOf(school) {
  const { spec, ball, ring, deep, long, wide, high } = school;
  if (hovers(spec)) return { half: [ring * 1.5, deep * 1.1, ring * 1.5], inside: (x, y, z) => inCloud(school, x, y, z), turns: false };
  const round = { half: [ring, deep, ring], turns: true };
  const outward = (x, z) => (x * x + z * z) / ring ** 2;
  if (spec.shape === 'tower') return { ...round, inside: (x, y, z) => outward(x, z) < 1 && outward(x, z) > 0.4 && abs(y) < deep };
  if (ball > 0.5) return { ...round, inside: (x, y, z) => outward(x, z) + (y / deep) ** 2 < 1 && outward(x, z) > 0.06 };
  // a stream, seen along its way
  return { half: [wide, high, long], inside: (x, y, z) => (x / wide) ** 2 + (y / high) ** 2 < 1 - pow(abs(z) / long, 2.4), turns: false };
}

/** places closer and closer to each other, until there is room for everybody */
function spotsIn(water, { crowd, spec, random }) {
  for (let apart = spec.room * spec.size * 1.15; ; apart *= 0.95) {
    const spots = looseGrid(water, apart, random);
    if (spots.length >= crowd.n) return spots;
  }
}
function looseGrid({ half, inside }, apart, random) {
  const spots = [];
  const [a, b, c] = half.map((h) => ceil(h / apart));
  for (let i = -a; i <= a; i++)
    for (let j = -b; j <= b; j++)
      for (let k = -c; k <= c; k++) {
        const [x, y, z] = [i + (j & 1) * 0.5, j, k + (j & 1) * 0.5].map((q) => (q + random.span(-0.16, 0.16)) * apart);
        if (inside(x, y, z)) spots.push([x, y, z]);
      }
  return spots;
}
/** any of the spots that are left. The first `taken` of them are gone */
function takeOne(spots, taken, random) {
  const k = taken + floor(random() * (spots.length - taken));
  const spot = spots[k];
  spots[k] = spots[taken];
  return spot;
}

/** puts fish i on its spot */
function seat(school, i, [a, b, c], turns) {
  const { crowd, spec, random, heading, long, spin } = school;
  const stays = hovers(spec);
  if (stays || turns) way.set(a, b, c);
  else way.set(heading.z * a + heading.x * c, b + heading.y * c, heading.z * c - heading.x * a); // across, up, along
  [crowd.x[i], crowd.y[i], crowd.z[i]] = [way.x, way.y, way.z];
  if (turns) way.set(-c * spin, 0, a * spin).normalize();
  else if (spec.shape === 'upright') way.set(0, -1, 0);
  else way.copy(heading);
  [crowd.hx[i], crowd.hy[i], crowd.hz[i]] = [way.x, way.y, way.z];
  const speed = stays ? 0 : spec.speed * crowd.pace[i];
  crowd.speed[i] = speed;
  way.multiplyScalar(speed);
  [crowd.mx[i], crowd.my[i], crowd.mz[i]] = [way.x, way.y, way.z];
  // who hovers holds this spot, who swims along strays to some side
  [crowd.ax[i], crowd.ay[i], crowd.az[i]] = stays ? [a, b, c] : [random.span(-1, 1), random.span(-1, 1), 0];
  crowd.extra[i] = spec.shape === 'upright' ? atan2(-heading.x, heading.z) : 0;
  crowd.left[i] = random() * 1.5;
  school.round[i] = turns ? 1 : 0;
  school.node[i] = (c / long + 1) * MIDDLE;
}
