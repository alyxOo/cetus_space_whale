// Encounters without a picture: who hears whom, who answers, comes over, swims along, flees or attacks, and how they leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRandom } from '../src/core/random.js';
import { SPECIES_IDS } from '../src/data/species.js';
import { arrival, attend, begin, hear, isBound, meet, settle, updateGroup } from '../src/life/groups.js';
import { createAnswers } from '../src/life/life/answers.js';
import { MANNERS } from '../src/life/social.js';
import { DT, stage, swim } from './sea.mjs';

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
      assert.notEqual(turn, null, `${mood}, seed ${seed}: they never leave`);
      assert.ok(turn < 1.3, `${mood}, seed ${seed}: they turn by ${((turn * 180) / Math.PI).toFixed(0)} degrees`);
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

test('friends stay with you when the camera flies off, as in the finale', () => {
  const s = stage('dolphin');
  const { group, scene, player, log } = s;
  attend(group, 'follow', Infinity);
  group.until = 1e9;
  swim(s, 10);
  for (let i = 0; i < 10 / DT; i++) {
    player.position.addScaledVector(player.forward, player.speed * DT);
    scene.eye.set(0, 300000, 0);
    scene.follow(DT, player, null);
    updateGroup(group, DT, scene);
  }
  assert.equal(group.mood, 'follow');
  assert.ok(!log.some(({ what }) => what === 'leave'), 'they have said goodbye');
  for (const { body } of group.members) assert.ok(body.position.distanceTo(player.position) < 60, 'somebody was left behind');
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
