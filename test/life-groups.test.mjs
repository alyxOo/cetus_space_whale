// The social life without a picture: habits, distances, touches, groups that become one or part, and what it costs. What happens when they meet you or
// others stands in life-encounters.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { SPECIES_IDS } from '../src/data/species.js';
import { createCalf } from '../src/life/calf.js';
import { SHAPES } from '../src/life/groups/shapes.js';
import { planTouch } from '../src/life/groups/touching.js';
import { inStep, WHIMS } from '../src/life/groups/whims.js';
import { begin, isBound, meet, merge, split, updateGroup } from '../src/life/groups.js';
import { PAIRS } from '../src/life/social/pairs.js';
import { feeling, MANNERS, SOCIAL } from '../src/life/social.js';
import { closeness, createGhost, createOutline, lookAhead, retrace, trace } from '../src/life/steering.js';
import { call, DT, planet, stage, swim, world } from './sea.mjs';

test('every pair of species has a feeling in both directions', () => {
  assert.equal(PAIRS.length, 36);
  for (const a of SPECIES_IDS) for (const b of SPECIES_IDS) assert.ok(MANNERS[feeling(a, b)], `${a} and ${b}`);
  assert.equal(feeling('dolphin', 'orca'), 'flee');
  assert.equal(feeling('humpback', 'orca'), 'drive');
  assert.equal(feeling('spermwhale', 'orca'), 'guard');
});

test('everything that the habits in social.js name can be done', () => {
  for (const species of SPECIES_IDS) {
    const { shape, day, spell, own } = SOCIAL[species];
    for (const name of Object.values(shape).flat()) assert.ok(SHAPES[name], `${species}: nobody knows the shape ${name}`);
    for (const whim of own.whims) assert.ok(WHIMS[whim], `${species}: nobody knows the whim ${whim}`);
    for (const mood of Object.keys(day)) assert.ok(shape[mood] && spell[mood], `${species}: ${mood} needs a shape and a spell`);
  }
});

for (const species of SPECIES_IDS)
  test(`${species}: no overlap and no jitter in any mood`, () => {
    for (const mood of Object.keys(SOCIAL[species].shape)) {
      const s = stage(species, 'humpback', { young: SOCIAL[species].calf ? 1 : 0 });
      const { group, player } = s;
      begin(group, mood, 1e9);
      const before = group.members.map((m) => ({ p: m.body.position.clone(), v: new Vector3() }));
      const v = new Vector3();
      let deepest = Infinity;
      let shake = 0;
      swim(s, 40, {
        speed: 0,
        steer: () => [0, 0],
        each(t) {
          player.position.copy(group.centre).y += 170;
          group.members.forEach((m, i) => {
            v.copy(m.body.position).sub(before[i].p).divideScalar(DT);
            if (t > 12) shake = Math.max(shake, v.distanceTo(before[i].v) / DT / group.L);
            before[i].v.copy(v);
            before[i].p.copy(m.body.position);
          });
          if (t > 12)
            for (const a of group.members)
              for (const b of group.members) if (a.index < b.index) deepest = Math.min(deepest, closeness(a.body, b.body).gap / group.L);
        },
      });
      assert.ok(deepest > -0.05, `${mood}: skins overlap by ${deepest.toFixed(3)} lengths`);
      assert.ok(shake < 20, `${mood}: jerks of ${shake.toFixed(1)} lengths per second squared`);
      for (const m of group.members) assert.ok(world.altitude(m.body.position, planet) > 2, `${mood}: under the ground`);
    }
  });

test('friends answer, come, swim along and say goodbye', () => {
  const s = stage('dolphin');
  s.calf = createCalf(s.player, createGhost('humpback', { age: 'calf' }), { seed: 3 });
  swim(s, 3);
  call(s);
  swim(s, 12);
  assert.equal(s.log[0].what, 'answer');
  assert.ok(s.log[0].at > 3.3, 'it answered before it could hear anything');
  assert.equal(s.group.mood, 'curious');
  call(s);
  swim(s, 20);
  assert.equal(s.group.mood, 'follow');
  const gap = Math.min(...s.group.members.map((m) => closeness(s.player, m.body).gap));
  assert.ok(gap < s.group.L * 3, `the closest is ${gap} units away`);
  // hard manoeuvres and a long journey: they stay with you
  swim(s, 8, { speed: 104, steer: () => [1.28, 0] });
  swim(s, 6, { speed: 900 });
  assert.equal(s.group.mood, 'follow');
  assert.ok(
    s.group.members.every((m) => m.body.position.distanceTo(s.player.position) < 160),
    'somebody was left behind',
  );
  swim(s, 230);
  assert.ok(
    s.log.some((l) => l.what === 'leave'),
    'they never left',
  );
  assert.ok(!isBound(s.group));
});

test('two neighbours are in step for as much of the time as their habits say', () => {
  for (const species of SPECIES_IDS) {
    const { pairs } = SOCIAL[species].own;
    let together = 0;
    for (let i = 0; i < 20000; i++) if (inStep({ group: { clock: i, social: SOCIAL[species] }, index: 0 })) together += 1 / 20000;
    assert.ok(Math.abs(together - pairs) < 0.01, `${species}: ${together.toFixed(2)} instead of ${pairs}`);
  }
});

test('they blow as seldom as their habits say, often together with a neighbour, and never through their belly', () => {
  for (const species of SPECIES_IDS.filter((id) => SOCIAL[id].breath))
    for (const mood of ['travel', 'rest', 'feed']) {
      const s = stage(species);
      const { group, events, scene } = s;
      const { length: n } = group.members;
      const blows = [];
      events.breathe = (body) => {
        blows.push({ body, at: scene.time });
        assert.ok(Math.cos(body.turned) > 0, `${species}, ${mood}: its blowhole is underneath`);
      };
      begin(group, mood, 1e9);
      group.restless = 1e9;
      swim(s, 200, {
        speed: 0,
        steer: () => [0, 0],
        each: () => (scene.eye.copy(group.centre), s.player.position.copy(group.centre).setLength(1700)),
      });
      const [least] = SOCIAL[species].breath;
      const most = (n * 200) / least + n;
      // narwhals eat on their backs and hold their breath meanwhile
      const few = species === 'narwhal' && mood === 'feed' ? 0 : n;
      assert.ok(blows.length > few && blows.length < most, `${species}, ${mood}: ${blows.length} blows of ${n} animals in 200 seconds`);
      if (species === 'orca' && mood === 'rest') {
        // the whole family comes up, one right after the other, and then nobody for a while
        const waits = blows.slice(1).map(({ at }, i) => at - blows[i].at);
        assert.ok(waits.filter((wait) => wait < 2).length > blows.length / 2 && Math.max(...waits) > 15, 'they do not breathe in turn');
      }
    }
});

test('two touch side by side and not one above the other, wherever on a planet they are', () => {
  const ahead = new Vector3(0, 0, 1);
  for (const up of [new Vector3(0, 1, 0), new Vector3(1, 0, 0), new Vector3(-0.6, -0.8, 0)]) {
    const left = new Vector3().crossVectors(up, ahead);
    const touches = (way) => {
      const { group, scene, player } = stage('orca', 'humpback', { count: 2 });
      scene.follow(DT, player, null);
      begin(group, 'social', 1e9);
      const [a, b] = group.members.map(({ body }) => body);
      for (const body of [a, b]) {
        body.heading.setFromRotationMatrix(new Matrix4().makeBasis(left, up, ahead));
        body.axes();
      }
      a.position.copy(up).multiplyScalar(1500);
      b.position.copy(a.position).addScaledVector(way, 0.4 * group.L);
      for (let i = 0; i < 30 && !group.contact; i++) planTouch(group, scene);
      return !!group.contact;
    };
    assert.ok(touches(left), `side by side, up is ${up.toArray()}`);
    assert.ok(!touches(up), `above each other, up is ${up.toArray()}`);
  }
});

test('large and small ones that race side by side see each other stand still', () => {
  for (const speed of [40, 6500, 16000]) {
    const outlines = ['humpback', 'dolphin'].map((species) => {
      const body = createGhost(species);
      const before = retrace(null, body, DT);
      body.position.z += speed * DT;
      return retrace(before, body, DT);
    });
    for (const { vz } of outlines) assert.ok(Math.abs(vz - speed) < 1, `${vz.toFixed(0)} instead of ${speed} units a second`);
  }
});

test('for two that want to touch fins do not count, only bodies', () => {
  for (const species of ['orca', 'humpback', 'dolphin', 'spermwhale']) {
    const [a, b] = [createGhost(species), createGhost(species)];
    const L = a.length;
    const still = trace(createOutline(a));
    const comes = createOutline(b);
    for (const [apart, soon] of [
      [0.7, false],
      [0.35, true],
    ]) {
      b.position.set(apart * L, 0, 0);
      const { when } = lookAhead(still, trace(comes, -0.08 * L, 0, 0), 0.01 * L, -L, 2.4);
      assert.ok(
        soon ? when > 1 && when < 2.4 : when === Infinity,
        `${species}: ${apart} lengths apart they are too close in ${when.toFixed(2)} s`,
      );
    }
  }
});

test('dolphins flee from an orca, humpbacks go for it, sperm whales close ranks', () => {
  const dolphins = stage('dolphin', 'orca');
  call(dolphins);
  swim(dolphins, 5, { speed: 0 });
  const d0 = dolphins.group.centre.distanceTo(dolphins.player.position);
  assert.equal(dolphins.group.mood, 'flee');
  swim(dolphins, 5, { speed: 0 });
  assert.ok(dolphins.group.centre.distanceTo(dolphins.player.position) > d0 + 60);
  assert.equal(dolphins.log.length, 0, 'whoever flees keeps silent');

  const humpbacks = stage('humpback', 'orca');
  call(humpbacks);
  swim(humpbacks, 2, { speed: 0 });
  assert.equal(humpbacks.group.mood, 'drive');

  const spermwhales = stage('spermwhale', 'orca', { young: 1 });
  call(spermwhales);
  swim(spermwhales, 14, { speed: 0 });
  assert.equal(spermwhales.group.shape, 'rosette');
  const { group } = spermwhales;
  const middle = new Vector3();
  for (const m of group.members) middle.addScaledVector(m.body.position, 1 / group.members.length);
  for (const m of group.members)
    assert.ok(m.body.forward.dot(middle.clone().sub(m.body.position).normalize()) > 0.8, 'a head points outward');
  const calf = group.members.find((m) => m.calf).calf;
  assert.ok(calf.animal.position.distanceTo(middle) < group.L * 0.5, 'the calf is not in the middle');
});

test('groups merge unless they are too many together, and split again', () => {
  const { group: a, scene } = stage('orca', 'humpback', { count: 5 });
  const { group: b } = stage('orca', 'humpback', { count: 5, seed: 9 });
  const { group: large } = stage('orca', 'humpback', { count: 6, seed: 4 });
  a.mood = b.mood = large.mood = 'travel';
  for (const other of [b, large]) other.centre.copy(a.centre).x += 30;
  assert.ok(a.members.length + large.members.length > a.social.largest);
  assert.equal(meet(a, large, scene), '');
  assert.equal(meet(a, b, scene), 'merge');
  merge(a, b);
  assert.equal(a.members.length, 10);
  // one half swims off while two of them touch: nobody trails after the other
  const [stays, leaves] = [a.members[0], a.members[9]];
  a.contact = {
    a: leaves,
    b: stays,
    rubs: false,
    side: 1,
    out: 2,
    up: 0,
    ahead: 1,
    far: 3,
    near: 1,
    takes: 5,
    stays: 9,
    leaves: false,
    slide: 0,
  };
  stays.close = 1;
  const c = split(a);
  assert.equal(a.contact, null);
  assert.equal(stays.close, 0);
  assert.equal(a.members.length + c.members.length, 10);
  assert.ok(c.members.every((m) => m.group === c));
});

test('sixty animals cost little', () => {
  const all = ['humpback', 'orca', 'dolphin', 'spermwhale', 'narwhal', 'manta', 'hammerhead', 'dolphin'].map((species, i) =>
    stage(species, 'humpback', { seed: i * 7 + 1, young: SOCIAL[species].calf ? 1 : 0 }),
  );
  const { scene, player } = all[0];
  const groups = all.map((s) => s.group);
  const animals = groups.reduce((n, g) => n + g.members.length, 0);
  const frame = () => {
    scene.eye.copy(player.position);
    scene.follow(DT, player, null);
    for (const g of groups) {
      g.restless = 50;
      updateGroup(g, DT, scene);
    }
  };
  for (let i = 0; i < 600; i++) frame();
  const start = performance.now();
  for (let i = 0; i < 1200; i++) frame();
  const each = (performance.now() - start) / 1200;
  console.log(`${animals} animals in ${groups.length} groups: ${each.toFixed(2)} ms per frame`);
  assert.ok(each < 6);
});
