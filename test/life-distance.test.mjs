// Do they swim through each other, and do they swim like a block? Measured on the drawn bodies with fins, flukes and wings (test/bodies.mjs),
// for every species, everything it does, alone, with you and when groups meet. All lengths are shares of the body length.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { SPECIES_IDS } from '../src/data/species.js';
import { advanceClock, between, createAnimal, shapeOf, spaceBetween } from './bodies.mjs';

const { attend, begin, createGroup, createScene, settle, updateGroup } = await import('../src/life/groups.js');
const { createCalf } = await import('../src/life/calf.js');
const { createEscorts } = await import('../src/life/escorts.js');
const { feeling, SOCIAL } = await import('../src/life/social.js');
const { clearance, createOutline, spinBody, trace } = await import('../src/life/steering.js');

const DEEPEST = 0.085; // so far a fin may sink in for a moment
const TOUCH = 0.012; // from here on it counts
const OFTEN = 0.04; // the share of the time in which that may happen
const planet = { id: 'p', kind: 'planet', position: new Vector3(), radius: 1200 };
const home = { position: planet.position, radius: planet.radius, body: planet };
const world = { altitude: (p, b) => p.distanceTo(b.position) - b.radius, nearest: () => planet };
const events = { answer() {}, join() {}, leave() {}, chat() {}, sign() {}, breathe() {} };
const real = (species, options) => createAnimal(species, { detail: 'low', ...options });
const degrees = (a) => (a * 180) / Math.PI;
let stamp = 0;

/** a sea of its own with you in it. groups: [species, count, young, place, goal, mood] */
function sea(me = 'humpback', calf = false) {
  const scene = createScene(world, events);
  scene.planet = planet;
  const player = real(me, { seed: 4 });
  player.position.set(0, 1500, 0);
  const own = calf && SOCIAL[me].calf ? createCalf(player, real(me, { seed: 57, age: 'calf' }), { seed: 57 }) : null;
  const s = { scene, player, calf: own, groups: [] };
  s.add = (species, { count = SOCIAL[species].cast[1], young = 0, seed = 5, at = [60, 1450, 60], to = [300, 1450, 300] } = {}) => {
    const group = createGroup({ species, count, young, home, seed, makeBody: real });
    group.centre.set(...at);
    group.goal.set(...to);
    group.heading.setFromUnitVectors(new Vector3(0, 0, 1), group.goal.clone().sub(group.centre).normalize());
    group.axes();
    settle(group);
    s.groups.push(group);
    return group;
  };
  /** you: how you swim, or null when you only look on from above */
  s.step = (dt, you = null) => {
    stamp++;
    advanceClock(dt);
    if (you) {
      const [speed, yaw, lift] = you(scene.time);
      player.speed += (speed - player.speed) * 1.5 * dt;
      spinBody(player, yaw * dt, lift * dt, 0);
      player.lean = -yaw * 0.5;
      player.swim(dt, { yaw, lift, fast: 0.3 });
      player.position.addScaledVector(player.forward, player.speed * dt);
      if (player.position.length() < 1290) player.position.setLength(1290);
    } else if (!s.stays) player.position.copy(s.groups[0].centre).y += 170;
    player.place();
    scene.eye.copy(player.position);
    if (!you) scene.eye.copy(s.groups[0].centre).addScaledVector(s.groups[0].ceiling, 60);
    own?.update(dt, {});
    scene.follow(dt, player, own?.animal ?? null);
    for (const group of s.groups) updateGroup(group, dt, scene);
  };
  /** every two bodies that are close: how deep they sink into each other, as a share of the smaller one. Mothers and their calves touch */
  s.look = (withYou) => {
    const list = s.groups.flatMap((g) =>
      g.members.flatMap((m) => [{ body: m.body, m }, ...(m.calf ? [{ body: m.calf.animal, m, young: true }] : [])]),
    );
    if (withYou) list.push({ body: player }, ...(own ? [{ body: own.animal, young: true }] : []));
    let deepest = 0;
    let who = '';
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, b] = [list[i], list[j]];
        const L = Math.min(a.body.length, b.body.length);
        // a mother and her calf lie skin to skin, that is measured in life-calf.test.mjs
        if (a.m === b.m && (a.young || b.young)) continue;
        const { all, where } = between(a.body, b.body, stamp, 0.02 * L);
        const whole = Math.max(a.body.length, b.body.length) / (a.young || b.young ? 1 : Infinity) || L;
        if (-all / Math.max(L, whole) <= deepest) continue;
        deepest = -all / Math.max(L, whole);
        who = `${a.body.species}${a.young ? ' calf' : ''} and ${b.body.species}${b.young ? ' calf' : ''}: ${where}`;
      }
    return { deepest, who };
  };
  return s;
}
/** simulates some seconds and looks a few times a second. Returns the deepest overlap and how often there was one */
function watch(s, seconds, { dt = 1 / 30, you = null, skip = 5, every = 0.4, each } = {}) {
  let [deepest, who, often, looks, next] = [0, '', 0, 0, skip];
  for (let t = 0; t < seconds; t += dt) {
    s.step(dt, you);
    each?.(t);
    if (t < next) continue;
    next = t + every;
    looks++;
    const now = s.look(!!you || s.stays);
    if (now.deepest > TOUCH) often += 1;
    if (now.deepest > deepest) [deepest, who] = [now.deepest, `${now.who}, after ${t.toFixed(1)} s`];
  }
  return { deepest, who, often: often / looks };
}
/** collects what went wrong in many scenes and tells all of it at once */
function verdict() {
  const bad = [];
  let sum = 0;
  let count = 0;
  return {
    add(name, { deepest, who, often }) {
      sum += often;
      count++;
      if (deepest > DEEPEST) bad.push(`${name}: ${deepest.toFixed(3)} deep (${who})`);
      else if (often > 0.2) bad.push(`${name}: ${(often * 100).toFixed(0)} % of the time (${who})`);
    },
    end() {
      assert.deepEqual(bad, []);
      assert.ok(sum / count < OFTEN, `overlaps in ${((sum / count) * 100).toFixed(1)} % of the time on average`);
    },
  };
}
const swimAbout = (t) => [42, 0.35 * Math.sin(t * 0.23), 0.15 * Math.sin(t * 0.31)];

test('nobody swims through its own group, whatever they do', () => {
  const all = verdict();
  for (const species of SPECIES_IDS) {
    const { shape, calf, cast } = SOCIAL[species];
    if (cast[1] < 2) continue;
    const moods = { flee: null, guard: null, ...shape };
    const scenes = Object.entries(moods).flatMap(([mood, s]) => [s].flat().map((one) => [mood, one]));
    for (const [mood, one] of scenes) {
      if (mood === 'sing') continue;
      const s = sea();
      const group = s.add(species, { young: calf ? 1 : 0 });
      begin(group, mood, 1e9);
      if (one) group.shape = one;
      settle(group);
      if (mood === 'flee') {
        s.stays = true;
        s.player.position.copy(group.centre).addScaledVector(group.right, 60);
        group.from.copy(s.player.position);
      }
      all.add(`${species} ${mood} ${group.shape}`, watch(s, 22));
    }
  }
  all.end();
});

test('nobody swims through you or your calf', () => {
  const all = verdict();
  for (const species of SPECIES_IDS)
    for (const me of new Set([species, 'humpback', 'dolphin'])) {
      const tells = feeling(species, me);
      const mood = { drive: 'drive', hunt: 'hunt', kin: 'follow', friend: 'follow', calm: 'curious' }[tells];
      if (!mood) continue;
      const s = sea(me, true);
      const group = s.add(species, { young: SOCIAL[species].calf ? 1 : 0, at: [40, 1500, 0] });
      attend(group, mood, 1e9);
      group.until = 1e9;
      all.add(`${species} ${mood} ${me}`, watch(s, 24, { you: swimAbout }));
    }
  all.end();
});

test('groups that meet make room for each other, and for you', () => {
  const all = verdict();
  for (const [a, b] of [
    ['dolphin', 'orca'],
    ['humpback', 'dolphin'],
    ['hammerhead', 'manta'],
    ['orca', 'orca'],
    ['narwhal', 'bluewhale'],
  ])
    for (const cross of [false, true]) {
      const s = sea();
      s.add(a, { young: SOCIAL[a].calf ? 1 : 0, at: [0, 1500, -110], to: [0, 1500, 900] });
      s.add(b, { seed: 9, at: cross ? [100, 1500, 0] : [2, 1500, 110], to: cross ? [-900, 1500, 0] : [0, 1500, -900] });
      for (const group of s.groups) {
        begin(group, 'travel', 1e9);
        group.restless = 99;
      }
      all.add(`${a} ${cross ? 'crosses' : 'meets'} ${b}`, watch(s, 16, { skip: 0.5, every: 0.2 }));
    }
  for (const species of ['dolphin', 'hammerhead', 'spermwhale'])
    for (const speed of [42, 104]) {
      const s = sea('humpback', true);
      s.player.position.set(0, 1500, -speed * 3);
      s.calf.reset();
      const group = s.add(species, { at: [1, 1500, 20], to: [0, 1500, -900] });
      begin(group, 'travel', 1e9);
      group.restless = 99;
      all.add(`you at ${speed} through ${species}`, watch(s, 7, { you: () => [speed, 0, 0], skip: 0.5, every: 0.1 }));
    }
  all.end();
});

test('everybody swims for itself', () => {
  for (const species of SPECIES_IDS) {
    const { cast, shape } = SOCIAL[species];
    if (cast[1] < 3) continue;
    const s = sea();
    const group = s.add(species, {});
    begin(group, 'travel', 1e9);
    settle(group);
    const { members, L } = group;
    const n = members.length;
    const history = [];
    let [change, beats, turns, speeds, looks, changes] = [0, 0, 0, 0, 0, 0];
    const mean = new Vector3();
    for (let i = 0; i < 40 * 20; i++) {
      s.step(1 / 20);
      if (i % 20) continue;
      const now = { at: members.map((m) => m.body.position.clone()), beat: members.map((m) => m.body.uniforms.uWave.value[0]) };
      history.push(now);
      if (history.length < 8) continue;
      mean.set(0, 0, 0);
      for (const m of members) mean.addScaledVector(m.body.forward, 1 / n);
      mean.normalize();
      const pace = members.reduce((sum, m) => sum + m.body.speed / n, 0);
      turns += members.reduce((sum, m) => sum + Math.acos(Math.min(1, m.body.forward.dot(mean))) / n, 0);
      speeds += Math.sqrt(members.reduce((sum, m) => sum + (m.body.speed - pace) ** 2 / n, 0)) / pace;
      looks++;
      const old = history[history.length - 11];
      if (!old || history.length < 16) continue;
      let [sum, step, pairs] = [0, 0, 0];
      for (let a = 0; a < n; a++)
        for (let b = a + 1; b < n; b++) {
          sum += (now.at[a].distanceTo(now.at[b]) - old.at[a].distanceTo(old.at[b])) ** 2;
          step += Math.abs(now.beat[a] - now.beat[b] - old.beat[a] + old.beat[b]) / (2 * Math.PI);
          pairs++;
        }
      change += Math.sqrt(sum / pairs) / L;
      beats += step / pairs;
      changes++;
    }
    const what = `${species} in ${shape.travel}: places change by ${(change / changes).toFixed(2)} lengths in 10 s, headings differ by ${degrees(turns / looks).toFixed(1)} degrees, speeds by ${((100 * speeds) / looks).toFixed(1)} %, tail beats by ${(beats / changes).toFixed(2)}`;
    assert.ok(change / changes > 0.2, what);
    assert.ok(degrees(turns / looks) > 1.2, what);
    assert.ok(speeds / looks > 0.03, what);
    assert.ok(beats / changes > 0.08, what);
  }
});

test('a turn runs through the group, nobody swings round with it', () => {
  for (const species of ['hammerhead', 'dolphin', 'orca', 'spermwhale', 'manta']) {
    const s = sea();
    const { largest } = SOCIAL[species];
    const group = s.add(species, { count: largest });
    begin(group, 'travel', 1e9);
    settle(group);
    group.restless = 1e9;
    for (let i = 0; i < 300; i++) s.step(1 / 30);
    // a new goal to the side
    const before = group.forward.clone();
    group.goal.copy(group.centre).addScaledVector(group.right, 900);
    const turned = new Map();
    let fastest = 0;
    const last = new Map(group.members.map((m) => [m, m.body.position.clone()]));
    for (let i = 0; i < 45 * 30; i++) {
      s.step(1 / 30);
      for (const m of group.members) {
        fastest = Math.max(fastest, m.body.position.distanceTo(last.get(m)) * 30);
        last.get(m).copy(m.body.position);
        if (!turned.has(m) && m.body.forward.dot(before) < Math.cos(0.6)) turned.set(m, i / 30);
      }
    }
    const times = [...turned.values()].sort((a, b) => a - b);
    assert.ok(times.length > largest * 0.7, `${species}: only ${times.length} of ${largest} have turned`);
    assert.ok(
      times.at(-1) - times[0] > 0.5 * SOCIAL[species].own.late,
      `${species}: all of them turn within ${(times.at(-1) - times[0]).toFixed(2)} s`,
    );
    assert.ok(fastest < 0.75 * group.dash, `${species}: somebody swam at ${(fastest / group.L).toFixed(1)} lengths a second in the turn`);
  }
});

test('the same from 20 to 144 frames a second', () => {
  for (const rate of [20, 144])
    for (const [species, mood] of [
      ['dolphin', 'travel'],
      ['orca', 'social'],
      ['manta', 'feed'],
      ['spermwhale', 'rest'],
    ]) {
      const s = sea();
      const group = s.add(species, { young: SOCIAL[species].calf ? 1 : 0 });
      begin(group, mood, 1e9);
      settle(group);
      let shake = 0;
      const last = group.members.map((m) => ({ p: m.body.position.clone(), v: null }));
      const v = new Vector3();
      const found = watch(s, 14, {
        dt: 1 / rate,
        each(t) {
          group.members.forEach((m, i) => {
            v.copy(m.body.position).sub(last[i].p).multiplyScalar(rate);
            if (last[i].v && t > 4) shake = Math.max(shake, (v.distanceTo(last[i].v) * rate) / group.L);
            last[i].v = v.clone();
            last[i].p.copy(m.body.position);
          });
        },
      });
      const title = `${species} ${mood} at ${rate} frames a second`;
      for (const m of group.members)
        for (const x of [...m.body.position.toArray(), ...m.body.heading.toArray()]) assert.ok(Number.isFinite(x), title);
      assert.ok(found.deepest < DEEPEST, `${title}: ${found.deepest.toFixed(3)} deep (${found.who})`);
      assert.ok(shake < 25, `${title}: jerks of ${shake.toFixed(0)} lengths per second squared`);
    }
});

test('companions of sharks and rays keep out of bodies', () => {
  const dt = 1 / 30;
  // nose, thickest place above, below and at the sides, root of the tail. In fish lengths, see KINDS in life/escorts.js
  const half = [
    [0.052, 0.062],
    [0.12, 0.062],
    [0.2, 0.07],
    [0.075, 0.062],
  ];
  const parent = { children: [], add: (child) => parent.children.push(child), remove() {} };
  const at = new Vector3();
  for (const species of ['whaleshark', 'manta', 'hammerhead']) {
    parent.children.length = 0;
    const escorts = createEscorts(parent);
    const host = real(species, { seed: 3 });
    escorts.attach(host);
    const eye = new Vector3();
    let [deep, looks, fish] = [0, 0, 0];
    for (let i = 0; i < 25 / dt; i++) {
      stamp++;
      advanceClock(dt);
      const yaw = 0.35 * Math.sin(i * dt * 0.4);
      host.speed = 40;
      spinBody(host, yaw * dt, 0.1 * Math.sin(i * dt * 0.3) * dt, 0);
      host.swim(dt, { yaw, lift: 0, fast: 0.2 });
      host.position.addScaledVector(host.forward, host.speed * dt);
      host.place();
      eye.copy(host.position).addScaledVector(host.forward, -20);
      escorts.update(dt, i * dt, eye, [host]);
      if (i % 15 || i < 90) continue;
      const shape = shapeOf(host, stamp);
      parent.children[0].children.forEach(({ geometry: { instanceCount, attributes } }, kind) => {
        for (let k = 0; k < instanceCount; k++) {
          const size = attributes.aP.getW(k);
          at.set(attributes.aP.getX(k), attributes.aP.getY(k), attributes.aP.getZ(k)).add(eye);
          const [h, w] = half[kind];
          // small, so its thickness all around the middle is enough
          const r = Math.max(h, w) * size * 0.6;
          const points = [r, 0, 0, -r, 0, 0, 0, r, 0, 0, -r, 0, 0, 0, r, 0, 0, -r].map((x, j) => x + at.getComponent(j % 3));
          let gap = Infinity;
          for (const piece of shape.pieces)
            if (Math.hypot(piece.x - at.x, piece.y - at.y, piece.z - at.z) < piece.r + size)
              gap = Math.min(gap, spaceBetween(piece.at, points));
          looks++;
          if (gap < -0.12 * size) deep++;
        }
        fish += instanceCount;
      });
    }
    assert.ok(fish > 0, `${species} has no companions`);
    assert.ok(deep / looks < 0.06, `${species}: companions inside it ${((100 * deep) / looks).toFixed(1)} % of the time`);
  }
});

test('the outlines for steering fit the bodies that are drawn', () => {
  for (const species of SPECIES_IDS) {
    const a = real(species, { seed: 1 });
    const b = real(species, { seed: 3 });
    const [A, B] = [createOutline(a), createOutline(b)];
    const L = a.length;
    let [touching, missed] = [0, 0];
    for (let i = 0; i < 700; i++) {
      stamp++;
      const [x, y, z] = [((i * 0.7548) % 1) - 0.5, ((i * 0.5698) % 1) - 0.5, ((i * 0.3819) % 1) - 0.5];
      for (const [o, k] of [
        [a, 1],
        [b, 2],
      ])
        o.swim(0.05, { yaw: 0.3 * Math.sin(i * 0.05 * k), lift: 0.15 * Math.sin(i * 0.07 * k), fast: 0.3 });
      b.heading.identity();
      b.axes();
      spinBody(b, 0.8 * y, 0.6 * z, 0.8 * x);
      b.position.set(x * 0.9 * L * (species === 'manta' ? 2 : 1), y * 0.6 * L, z * 1.7 * L);
      a.place();
      b.place();
      const { all } = between(a, b, stamp, 0.1 * L);
      if (all > -0.01 * L) continue;
      touching++;
      if (clearance(trace(A), trace(B), 2 * L, 2 * L).gap > 0.05 * L) missed++;
    }
    assert.ok(touching > 10, `${species}: only ${touching} touches to compare`);
    assert.ok(
      missed <= touching * 0.05,
      `${species}: ${missed} of ${touching} touches are missed by the outlines in life/steering/outline.js`,
    );
  }
});
