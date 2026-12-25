// The social life without a picture: distances, answers, coming and going, and what it costs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { createRandom } from '../src/core/random.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { createCalf } from '../src/life/calf.js';
import { SHAPES } from '../src/life/groups/shapes.js';
import { planTouch } from '../src/life/groups/touching.js';
import { inStep, WHIMS } from '../src/life/groups/whims.js';
import {
  arrival,
  attend,
  begin,
  createGroup,
  createScene,
  hear,
  isBound,
  meet,
  merge,
  settle,
  split,
  updateGroup,
} from '../src/life/groups.js';
import { createAnswers } from '../src/life/life/answers.js';
import { PAIRS } from '../src/life/social/pairs.js';
import { feeling, MANNERS, SOCIAL } from '../src/life/social.js';
import { closeness, createGhost, createOutline, lookAhead, retrace, spinBody, trace } from '../src/life/steering.js';

const DT = 1 / 60;
const planet = { id: 'p', kind: 'planet', position: new Vector3(), radius: 1200 };
const world = { altitude: (p, b) => p.distanceTo(b.position) - b.radius };

function stage(species, me = 'humpback', { count, young = 0, seed = 5 } = {}) {
  const log = [];
  const note = (what) => (a, b) => log.push({ what, at: scene.time, group: b ?? a });
  const events = { answer: note('answer'), join: note('join'), leave: note('leave'), chat() {}, breathe() {}, sign() {} };
  const scene = createScene(world, events);
  scene.planet = planet;
  const player = createGhost(me);
  player.position.set(0, 1500, 0);
  const home = { position: planet.position, radius: planet.radius, body: planet };
  const group = createGroup({ species, count: count ?? SOCIAL[species].cast[1], young, home, seed });
  group.centre.set(150, 1450, 120);
  group.goal.set(300, 1450, 300);
  settle(group);
  return { scene, player, group, log, events };
}
/** you swim along on gentle curves, or as steer(t) says */
function swim(s, seconds, { speed = 42, steer = (t) => [0.35 * Math.sin(t * 0.23), 0.15 * Math.sin(t * 0.31)], each } = {}) {
  const { scene, player, group } = s;
  for (let i = 0; i < seconds * 60; i++) {
    const [yaw, lift] = steer(scene.time);
    player.speed += (speed - player.speed) * 0.03;
    spinBody(player, yaw * DT, lift * DT, 0);
    player.position.addScaledVector(player.forward, player.speed * DT);
    if (player.position.length() < 1290) player.position.setLength(1290);
    scene.eye.copy(player.position);
    s.calf?.update(DT);
    scene.follow(DT, player, s.calf?.animal ?? null);
    updateGroup(group, DT, scene);
    each?.(scene.time);
  }
}
const call = (s, wait = 0.3) =>
  hear(s.group, { from: s.player.position, species: s.player.species, kind: 'call', at: s.scene.time + wait });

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

test('whoever leaves you swims on and does not turn round', () => {
  const way = new Vector3();
  for (const mood of ['follow', 'curious'])
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const s = stage('orca', 'humpback', { seed });
      const { group, scene } = s;
      group.restless = 1e9;
      attend(group, mood, 30);
      group.until = scene.time + 30;
      let turn = null;
      // you swim round in a wide circle meanwhile
      swim(s, 32, {
        steer: () => [0.12, 0],
        each() {
          if (turn !== null || isBound(group)) return;
          way.subVectors(group.goal, group.centre);
          turn = way.angleTo(group.members[0].body.forward);
        },
      });
      assert.ok(turn < 1.3, `${mood}, seed ${seed}: they turn by ${((turn * 180) / Math.PI).toFixed(0)} degrees`);
    }
});

test('two neighbours are in step for as much of the time as their habits say', () => {
  for (const species of SPECIES_IDS) {
    const { pairs } = SOCIAL[species].own;
    let together = 0;
    for (let i = 0; i < 20000; i++) if (inStep({ group: { clock: i, social: SOCIAL[species] }, index: 0 })) together += 1 / 20000;
    assert.ok(Math.abs(together - pairs) < 0.01, `${species}: ${together.toFixed(2)} instead of ${pairs}`);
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

test('your own kind touches you now and then, however it was turning when it came', () => {
  const s = stage('orca', 'orca');
  const { group } = s;
  group.motion.yaw = 0.2;
  attend(group, 'follow', Infinity);
  group.until = 1e9;
  let touched = 0;
  swim(s, 90, { speed: 25, steer: () => [0, 0], each: () => (touched += group.contact?.near === 1 ? DT : 0) });
  assert.ok(touched > 5, `they touched you for ${touched.toFixed(1)} seconds in a minute and a half`);
});

test('animals without a voice answer with their body, a manta with a somersault', () => {
  for (const species of ['whaleshark', 'hammerhead', 'manta']) {
    const s = stage(species);
    const { group, player } = s;
    const seen = (v) => v.applyQuaternion(player.heading.clone().invert());
    attend(group, 'curious', 1e9);
    swim(s, 10);
    group.exchanges = MANNERS.calm.joins - 1; // with this answer they join you
    hear(group, { from: player.position, species: 'humpback', kind: 'call', at: s.scene.time, answers: true });
    let member = null;
    const start = new Vector3();
    let [over, farthest, turned] = [false, 0, 0];
    swim(s, 14, {
      each() {
        member ??= group.members.find(({ gesture }) => gesture > 0);
        if (!member) return;
        const { body, loops } = member;
        turned = Math.max(turned, Math.abs(Math.sin(body.turned / 2)));
        const place = seen(body.position.clone().sub(player.position));
        if (!loops) return;
        if (!over && farthest === 0) start.copy(place);
        farthest = Math.max(farthest, place.distanceTo(start), 0.01);
        over ||= seen(body.up.clone()).y < -0.8;
      },
    });
    assert.equal(group.mood, 'follow');
    assert.ok(member, `${species}: nobody has answered`);
    assert.equal(member.gesture > 0, false, 'it is over by now');
    if (species !== 'manta') {
      assert.ok(turned > (species === 'whaleshark' ? 0.95 : 0.5), `${species}: it hardly turned`);
      continue;
    }
    assert.ok(over, 'the manta was never on its back');
    assert.ok(farthest < 5 * group.L, `it was swept ${(farthest / group.L).toFixed(1)} lengths away`);
    assert.ok(seen(member.body.up.clone()).y > 0.7 && member.body.forward.dot(player.forward) > 0.7, 'it does not swim on beside you');
  }
});

test('a low voice is heard from farther away than a high one, whoever listens', () => {
  const hears = (listener, caller, far) => {
    const { group } = stage(listener);
    const from = group.centre.clone().add(new Vector3(far, 0, 0));
    return arrival(group, { from, species: caller, strength: 1 }, 10, 1000) < Infinity;
  };
  assert.ok(hears('dolphin', 'bluewhale', 2000), 'a dolphin hears a blue whale far away');
  assert.ok(!hears('bluewhale', 'dolphin', 2000), 'but the blue whale does not hear the dolphin');
  assert.ok(hears('bluewhale', 'dolphin', 600));
  for (const fish of ['whaleshark', 'hammerhead', 'manta']) {
    assert.ok(hears(fish, 'bluewhale', 600));
    assert.ok(!hears(fish, 'bluewhale', 900), `a ${fish} only notices what is close`);
  }
});

test('a singer is seen to sing as long as its phrase is heard', () => {
  const s = stage('humpback', 'humpback', { count: 1 });
  const { group, events } = s;
  const [{ body }] = group.members;
  let since = null;
  events.chat = (member, from, kind) => {
    assert.equal(kind, 'song');
    since ??= s.scene.time;
  };
  begin(group, 'sing', 1e9);
  Object.assign(group, { restless: 1e9, chatAt: 0.1 });
  swim(s, 8.5, {
    speed: 0,
    steer: () => [0, 0],
    each: (t) => since === null || t < since + 0.1 || assert.equal(body.voice, 1, `after ${t - since} s`),
  });
  assert.ok(since !== null);
});

test('nobody takes up an old conversation while others are talking', () => {
  const s = stage('orca');
  const { group, scene, events } = s;
  const still = { speed: 0, steer: () => [0, 0] };
  let calls = 0;
  events.chat = () => calls++;
  begin(group, 'travel', 1e9);
  Object.assign(group, { restless: 1e9, chatAt: 0.1 });
  swim(s, 0.2, still);
  assert.ok(calls === 1 && group.calls > 0, 'they are in the middle of it');
  scene.time += 60; // so long they were too far away from you to be heard
  scene.spoke({}); // and somebody else has just begun
  swim(s, 14, still);
  assert.equal(calls, 1);
});

test('a long song is answered again and again', () => {
  const s = stage('dolphin');
  const spread = createAnswers({ scene: s.scene, groups: [s.group], chance: createRandom(3) });
  let tellIn = 0;
  swim(s, 90, {
    // as in play/rules/voice.js
    each() {
      if ((tellIn -= DT) > 0) return;
      tellIn = 1.1;
      spread({ from: s.player.position, species: 'humpback', kind: 'song', strength: 1 });
    },
  });
  const answers = s.log.filter(({ what }) => what === 'answer').map(({ at }) => at);
  assert.ok(answers.length >= 6, `only ${answers.length} answers to 90 seconds of song`);
  for (let i = 1; i < answers.length; i++) assert.ok(answers[i] - answers[i - 1] > 8, 'they answer too often');
});

test('whoever has noticed you comes over, also from a meal at the ground', () => {
  for (const species of SPECIES_IDS)
    for (const mood of ['travel', 'feed']) {
      const s = stage(species);
      const { group, player } = s;
      group.centre.set(900, 900, 0).setLength(1290);
      settle(group);
      begin(group, mood, 60);
      // as in life/visits.js
      Object.assign(group, { restless: 0, eager: true, speed: group.cruise * 3 });
      group.goal.copy(player.position);
      let came = Infinity;
      let fastest = 0;
      swim(s, 25, {
        each(t) {
          if (group.mood === 'curious') came = Math.min(came, t);
          else if (came === Infinity) fastest = Math.max(fastest, group.speed);
        },
      });
      assert.ok(came < 20, `${species}: from ${mood} they have not come within 20 seconds`);
      assert.ok(fastest < 500, `${species}: from ${mood} they raced at ${fastest.toFixed(0)} units a second`);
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

test('whoever is frightened by others swims away from them, and not from you far behind', () => {
  for (const [scared, danger, me] of [
    ['dolphin', 'orca', 'orca'],
    ['orca', 'humpback', 'humpback'],
  ]) {
    const s = stage(scared, me);
    const { group, scene, player } = s;
    const { group: others } = stage(danger, me, { seed: 9 });
    group.centre.set(0, 1500, 0);
    others.centre.set(-100, 1500, 0);
    player.position.set(1100, 1500, 0);
    for (const g of [group, others]) {
      settle(g);
      begin(g, 'travel', 1e9);
    }
    meet(group, others, scene);
    assert.ok(['flee', 'wary'].includes(group.mood), `${scared}: ${group.mood}`);
    // your voice from far behind does not make them turn round
    if (scared === 'orca') hear(group, { from: player.position, species: 'dolphin', kind: 'call', at: scene.time + 1, answers: false });
    swim(s, 8, { speed: 0, steer: () => [0, 0] });
    const far = group.centre.distanceTo(others.centre);
    assert.ok(far > 130, `${scared} are ${far.toFixed(0)} units away from the ${danger} after 8 seconds`);
  }
});

test('wild humpbacks chase orcas off, also when they were resting or eating', () => {
  for (const mood of ['travel', 'rest', 'feed', 'social']) {
    const s = stage('humpback');
    const { group, scene } = s;
    const { group: orcas } = stage('orca', 'humpback', { seed: 9 });
    group.centre.set(-150, 1500, 0);
    orcas.centre.set(0, 1500, 0);
    for (const g of [group, orcas]) {
      settle(g);
      begin(g, g === group ? mood : 'travel', 1e9);
    }
    let flees = Infinity;
    for (let second = 0; second < 40 && flees === Infinity; second++) {
      meet(group, orcas, scene);
      if (orcas.mood === 'wary') flees = second;
      swim(s, 1, { speed: 0, steer: () => [0, 0], each: () => updateGroup(orcas, DT, scene) });
    }
    assert.ok(
      flees < 20,
      `from ${mood}: they did not get to the orcas, ${group.centre.distanceTo(orcas.centre).toFixed(0)} units are left`,
    );
  }
});

test('groups merge, and split when they are too large', () => {
  const { group: a, scene } = stage('orca', 'humpback', { count: 6 });
  const { group: b } = stage('orca', 'humpback', { count: 6, seed: 9 });
  a.mood = b.mood = 'travel';
  b.centre.copy(a.centre).x += 30;
  assert.equal(meet(a, b, scene), 'merge');
  merge(a, b);
  assert.equal(a.members.length, 12);
  assert.ok(a.members.length > a.social.largest);
  // one half swims off while two of them touch: nobody trails after the other
  const [stays, leaves] = [a.members[0], a.members[11]];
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
  assert.equal(a.members.length + c.members.length, 12);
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
