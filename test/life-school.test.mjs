// Schools of small fish without a picture: does anybody touch, get lost or jump, is everybody somebody of its own, and what does it cost.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import './bodies.mjs'; // a stand-in for the graphics card
import { between } from '../src/core/crowd.js';
import { createRandom } from '../src/core/random.js';
import { advance, createSchool, HABITS, placeOf, settle } from '../src/life/school.js';

const { createShoals } = await import('../src/life/shoals.js');
const KINDS = Object.keys(HABITS);
const v = new Vector3();
/** the largest distance from the middle that still belongs to a school */
const reachOf = ({ spec, long, ring }) => (spec.shape === 'stream' ? Math.max(long, ring) : ring) * 2.2 + 6;

/**
 * The narrowest places between bodies: free water in body lengths, and how many overlap. Bodies are measured with all fins and the full sweep of the tail.
 * gliding: as they are seen now, gliding from one step to the next, otherwise where the last step has put them
 */
function closest(school, gliding = false) {
  const { crowd, spec, late, step } = school;
  const { n, mx, my, mz } = crowd;
  const t = gliding ? late - step : 0;
  const [x, y, z] = [crowd.x.map((q, i) => q + mx[i] * t), crowd.y.map((q, i) => q + my[i] * t), crowd.z.map((q, i) => q + mz[i] * t)];
  const seen = { ...crowd, x, y, z };
  const wide = spec.size * 1.4;
  const grid = new Map();
  const cell = (i) => [x[i], y[i], z[i]].map((q) => Math.floor(q / wide) + 500);
  const key = (a, b, c) => (a * 1024 + b) * 1024 + c;
  let least = Infinity;
  let touching = 0;
  for (let i = 0; i < n; i++) {
    const [a, b, c] = cell(i);
    for (let k = 0; k < 27; k++)
      for (const j of grid.get(key(a + (k % 3) - 1, b + (((k / 3) | 0) % 3) - 1, c + ((k / 9) | 0) - 1)) ?? []) {
        const free = between(seen, spec, j, i) / spec.size;
        least = Math.min(least, free);
        if (free < -0.005) touching++; // half a hundredth of a body is as exact as they are kept apart
      }
    const own = key(a, b, c);
    if (!grid.has(own)) grid.set(own, []);
    grid.get(own).push(i);
  }
  return { least, touching };
}
/** the five nearest neighbours of a fish */
function neighbours({ crowd: { x, y, z, n } }, i) {
  const all = [];
  for (let j = 0; j < n; j++) if (j !== i) all.push([(x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2 + (z[j] - z[i]) ** 2, j]);
  return all
    .sort((a, b) => a[0] - b[0])
    .slice(0, 5)
    .map((e) => e[1]);
}
/**
 * A school swims from goal to goal. ball: 1 for a turning ball, or closed ranks. whale: its speed, it swims through the middle every 6 seconds until
 * `calm` seconds before the end
 */
function swim(kind, { seconds, fps = 60, ball = 0, whale = 0, calm = 0, most = 900 }) {
  const random = createRandom(11);
  const habit = HABITS[kind];
  const count = Math.round(most * habit.count);
  const school = createSchool(kind, { count, random });
  school.ball = school.ballGoal = ball;
  settle(school);
  school.goal.set(60, 5, 40);
  const body = { position: new Vector3(), forward: new Vector3(0, 0, 1), length: 12.6, girth: 1.44, depth: 1.36, speed: whale };
  const was = Array.from({ length: count }, () => new Vector3());
  const out = { school, start: closest(school), least: Infinity, gliding: Infinity, touching: 0, worst: 0, looks: 0 };
  Object.assign(out, { grazes: 0, jump: 0, far: 0, away: 0, spent: 0, exchanged: 0 });
  const reach = reachOf(school);
  const away = new Float32Array(count); // seconds that each has been out of the school without a break
  let known;
  const frames = seconds * fps;
  const dt = 1 / fps;
  for (let f = 0; f < frames; f++) {
    const time = f * dt;
    if (school.goal.distanceTo(school.centre) < 15 || f % (12 * fps) === 0) random.ball(school.goal).multiplyScalar(70).add(school.centre);
    const hunted = whale > 0 && time < seconds - calm;
    if (hunted) {
      const turn = Math.floor(time / 6);
      body.forward.set(Math.sin(turn * 2.1), 0, Math.cos(turn * 2.1));
      body.position.copy(school.centre).addScaledVector(body.forward, ((time % 6) - 3) * whale);
    }
    const begin = performance.now();
    advance(school, dt, { bodies: hunted ? [body] : [] });
    out.spent += performance.now() - begin;
    for (let i = 0; i < count; i++) {
      placeOf(school, i, v);
      assert.ok(Number.isFinite(v.x + v.y + v.z), `${kind}: fish ${i} is nowhere after ${time} s`);
      if (time > 2) out.jump = Math.max(out.jump, v.distanceTo(was[i]) / dt);
      was[i].copy(v);
      const far = v.distanceTo(school.centre);
      if (time > 5) out.far = Math.max(out.far, far);
      away[i] = far > reach ? away[i] + dt : 0;
      out.away = Math.max(out.away, away[i]);
    }
    if (time > 2 && f % 7 === 0) {
      const now = closest(school);
      out.looks++;
      out.touching += now.touching;
      out.worst = Math.max(out.worst, now.touching);
      out.least = Math.min(out.least, now.least);
      const halfway = closest(school, true);
      out.gliding = Math.min(out.gliding, halfway.least);
      out.grazes += halfway.touching;
    }
    if (f === 6 * fps) known = Array.from({ length: 30 }, (_, k) => neighbours(school, (k * 7) % count));
    if (f === 18 * fps)
      out.exchanged =
        known.reduce((sum, old, k) => sum + neighbours(school, (k * 7) % count).filter((j) => !old.includes(j)).length, 0) / 150;
  }
  out.end = closest(school);
  return out;
}
/** how a school points, and how different its fish are */
function characters({ crowd: { n, hx, hy, hz, mx, my, mz } }) {
  const sum = new Vector3();
  const speeds = [];
  for (let i = 0; i < n; i++) {
    sum.add(v.set(hx[i], hy[i], hz[i]));
    speeds.push(Math.hypot(mx[i], my[i], mz[i]));
  }
  const together = sum.length() / n;
  sum.normalize();
  let spread = 0;
  for (let i = 0; i < n; i++) spread += (Math.acos(Math.min(1, v.set(hx[i], hy[i], hz[i]).dot(sum))) * 57.3) / n;
  const mean = speeds.reduce((a, b) => a + b) / n;
  const vary = Math.sqrt(speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / n) / mean;
  return { together, spread, mean, vary };
}
test('the space that a fish keeps free is as large as its real body, fins included', () => {
  const planet = { id: 'a', kind: 'planet', position: new Vector3(0, -3600, 0), radius: 3600 };
  const world = {
    voyage: { main: ['a'] },
    bodies: [planet],
    clouds: [],
    nearest: () => planet,
    altitude: (p, b) => p.distanceTo(b.position) - b.radius,
  };
  const shoals = createShoals(world, new Group());
  const looked = new Set();
  for (const school of shoals.list) {
    if (looked.has(school.kind)) continue;
    looked.add(school.kind);
    const { wide, high } = HABITS[school.kind];
    let over = 0;
    const { position } = school.picture.lists[0].mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      // a rod with thick round ends
      const end = Math.max(0, Math.abs(z) - 0.4) / 0.15;
      over = Math.max(over, Math.hypot(x / wide, y / high, end) - 1);
    }
    // only the very tips of a tail may reach out a little
    assert.ok(over < 0.2, `${school.kind} is larger than the space around it: ${over.toFixed(2)}`);
  }
  assert.equal(looked.size, KINDS.length);
  shoals.dispose();
});

test('schools live above the hills of a world and not in them', () => {
  const planet = { id: 'a', kind: 'planet', position: new Vector3(), radius: 7500 };
  /** mountains of up to 225 units */
  const ground = (p) => {
    const { x, y, z } = v.copy(p).normalize();
    const high = 0.55 * Math.sin(x * 9 + 1) * Math.cos(z * 8 + 2) + 0.3 * Math.sin(y * 21 + x * 17) + 0.15 * Math.sin(z * 47 + x * 39 + 2);
    return 225 * Math.sign(high) * Math.abs(high) ** 1.25;
  };
  const world = { bodies: [planet], clouds: [], altitude: (p, b) => p.distanceTo(b.position) - b.radius - ground(p) };
  const shoals = createShoals(world, new Group());
  const eye = new Vector3(0, 7500 + 200, 0);
  const forward = new Vector3(0, 0, 1);
  const up = new Vector3();
  let looks = 0;
  for (let i = 0; i < 20 * 400; i++) {
    // you swim round the world, always about as high above the ground
    up.copy(eye).normalize();
    forward.addScaledVector(up, -forward.dot(up)).normalize();
    eye.addScaledVector(forward, 3).addScaledVector(up, (90 - world.altitude(eye, planet)) * 0.05);
    shoals.update(1 / 20, eye, []);
    if (i % 20) continue;
    for (const { centre, place, radius, kind, shown } of shoals.list) {
      if (!place || shown < 1) continue;
      looks++;
      const high = world.altitude(centre, planet);
      assert.ok(
        high > radius,
        `${kind}: the middle of a school is ${high.toFixed(0)} units above the ground after ${i / 20} s, its radius is ${radius.toFixed(0)}`,
      );
    }
  }
  assert.ok(looks > 1000, `only ${looks} looks`);
  shoals.dispose();
});

test('a stream of fish rises over the hills on its way', () => {
  // steeper and closer together than its goals are apart
  const planet = { kind: 'planet', position: new Vector3(), radius: 3600, ground: ({ x, y }) => 130 * Math.sin(x / 80) * Math.cos(y / 90) };
  const world = { bodies: [planet], clouds: [], altitude: (p, b) => p.length() - b.radius - b.ground(p) };
  const shoals = createShoals(world, new Group());
  for (const shoal of shoals.list) shoal.seen = 0; // only their middles
  const eye = new Vector3(0, 0, 3600 + 150);
  let looks = 0;
  for (let i = 0; i < 20 * 400; i++) {
    shoals.update(1 / 20, eye, []);
    if (i % 5) continue;
    for (const { centre, place, kind, shown } of shoals.list) {
      if (!place || shown < 1) continue;
      looks++;
      const high = world.altitude(centre, planet);
      assert.ok(high > 0, `${kind}: the middle of a school is ${(-high).toFixed(0)} units deep in a hill after ${i / 20} s`);
    }
  }
  assert.ok(looks > 5000, `only ${looks} looks`);
  shoals.dispose();
});

for (const kind of KINDS)
  test(`${kind}: nobody touches, nobody gets lost, everybody is somebody`, () => {
    const { shape, speed, size } = HABITS[kind];
    for (const ball of [0, 1]) {
      const seconds = ball ? 30 : 60;
      const o = swim(kind, { seconds, ball });
      const { school } = o;
      const c = characters(school);
      const cost = (o.spent / (seconds * 30) / school.crowd.n) * 1000;
      console.log(
        `  ${kind}${ball ? ' closed up' : ''}, ${school.crowd.n} fish: least free water ${o.least.toFixed(3)} body lengths, ${o.touching} overlaps in ${o.looks} looks (between two steps ${o.gliding.toFixed(3)}, ${o.grazes} grazes), ` +
          `${(o.exchanged * 100).toFixed(0)} % other neighbours after 12 s, headings spread ${c.spread.toFixed(0)} degrees, speed +- ${(c.vary * 100).toFixed(0)} %, ` +
          `fastest ${(o.jump / speed).toFixed(1)} x the usual speed, ${cost.toFixed(2)} us a fish and step`,
      );
      assert.equal(o.start.touching, 0, 'overlaps right at the start');
      assert.equal(o.touching, 0, `overlaps, the worst ${o.least.toFixed(3)}`);
      // Gliding from step to step somebody may once in a while graze the water that is kept free for a sweeping tail. The bodies are far from touching
      assert.ok(o.gliding > -0.07, `overlaps between two steps: ${o.gliding.toFixed(3)}`);
      assert.ok(o.grazes < o.looks * 0.1, `${o.grazes} grazes between two steps in ${o.looks} looks`);
      // the last ones may fall behind in a sharp turn, but they catch up at once
      assert.ok(
        o.away < 3 && o.far < reachOf(school) * 1.5,
        `somebody got lost for ${o.away.toFixed(1)} s, ${o.far.toFixed(1)} units away`,
      );
      assert.ok(o.jump < speed * 2.6 + size * 8, `somebody jumped: ${o.jump.toFixed(1)} units a second`);
      assert.ok(o.exchanged > (shape === 'tower' ? 0.2 : 0.33), `always the same neighbours: ${o.exchanged.toFixed(2)}`);
      assert.ok(c.vary > 0.07, 'all equally fast');
      if (shape === 'stream' && !ball) {
        assert.ok(c.spread > 4, 'a block: everybody points the same way');
        assert.ok(c.together > 0.75, `a mess instead of a stream: ${c.together.toFixed(2)}`);
      }
      if (shape === 'upright') {
        let nose = 0;
        for (let i = 0; i < school.crowd.n; i++) nose += school.crowd.hy[i] / school.crowd.n;
        assert.ok(nose < -0.95, 'not nose down');
      }
    }
  });

test('a school behaves alike at 20 and at 144 frames a second', () => {
  for (const kind of KINDS) {
    const [slow, fast] = [20, 144].map((fps) => swim(kind, { seconds: 14, fps, most: 600 }));
    for (const o of [slow, fast]) assert.equal(o.touching, 0, `${kind}: overlaps, the worst ${o.least.toFixed(3)}`);
    const [a, b] = [slow, fast].map((o) => characters(o.school));
    assert.ok(
      Math.abs(a.mean - b.mean) < 0.25 * Math.max(a.mean, b.mean),
      `${kind}: ${a.mean.toFixed(2)} and ${b.mean.toFixed(2)} units a second`,
    );
    for (const o of [slow, fast]) assert.ok(o.away < 3, `${kind}: somebody got lost for ${o.away.toFixed(1)} s`);
  }
});

test('a whale swims through: they make way, hardly anybody touches, and behind it the school closes again', () => {
  for (const kind of KINDS) {
    const o = swim(kind, { seconds: 26, whale: 42, calm: 8 });
    const { n } = o.school.crowd;
    console.log(
      `  ${kind}: ${(o.touching / o.looks).toFixed(3)} touching pairs of ${n} fish at a time, at most ${o.worst}, deepest ${Math.min(0, o.least).toFixed(2)} body lengths, ` +
        `fastest ${o.jump.toFixed(0)} units a second`,
    );
    assert.ok(o.touching / o.looks < n * 0.001, `${kind}: too many touch`);
    assert.ok(o.worst <= Math.max(2, n * 0.01), `${kind}: ${o.worst} touch at once`);
    assert.equal(o.end.touching, 0, `${kind}: still touching when all is quiet again`);
    assert.ok(o.far < reachOf(o.school) + 45, `${kind}: somebody never came back`);
    const { crowd, centre, base } = o.school;
    let away = 0;
    for (let i = 0; i < n; i++)
      if (Math.hypot(crowd.x[i] + base.x - centre.x, crowd.y[i] + base.y - centre.y, crowd.z[i] + base.z - centre.z) > reachOf(o.school))
        away++;
    assert.equal(away, 0, `${kind}: ${away} are still far away`);
  }
});

test('three schools in sight cost little', () => {
  const random = createRandom(5);
  const schools = [
    ['sardine', 700],
    ['anthias', 500],
    ['lantern', 200],
  ].map(([kind, count]) => createSchool(kind, { count, random }));
  const once = () => {
    const begin = performance.now();
    for (const school of schools) advance(school, 1 / 30);
    return performance.now() - begin;
  };
  for (let i = 0; i < 200; i++) once();
  const times = Array.from({ length: 300 }, once).sort((a, b) => a - b);
  const usual = times[150];
  console.log(`  700, 500 and 200 fish: ${usual.toFixed(2)} ms a step, so ${(usual / 2).toFixed(2)} ms a frame at 60 frames a second`);
  assert.ok(usual < 12, `${usual} ms`);
});
