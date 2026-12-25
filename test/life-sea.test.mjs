// Who lives in a sea: groups that swim with you dive with you, wild ones go down now and then and leap out again, and food and schools of fish stand in the water
// while you are in there. Nobody gets into the floor or into the ice. Real worlds, only the graphics card is a stand-in.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, Vector3 } from 'three';
import { createRandom } from '../src/core/random.js';
import { at, openWorld, R } from './card.mjs';

const { camera } = await import('../src/render/stage.js');
const { attend, begin, createGroup, createScene, lift, settle, updateGroup } = await import('../src/life/groups.js');
const { keepOff } = await import('../src/life/groups/depths.js');
const { chooseGoal } = await import('../src/life/groups/goals.js');
const { createKin } = await import('../src/life/life/kin.js');
const { createVoices } = await import('../src/life/life/voices.js');
const { createShoals } = await import('../src/life/shoals.js');
const { createGhost, spinBody } = await import('../src/life/steering.js');
const { createSwarms } = await import('../src/world/swarms.js');

const DT = 1 / 30;
const DEEP = 130;
const hills = (x, y) => -DEEP + 12 * Math.sin(x / 80) * Math.cos(y / 95);
const pond = await openWorld('eyeball', hills);
const up = new Vector3();
const heightOf = ({ position }) => position.length() - R;
/** somebody who eats, but only looks */
const onlooker = () => ({
  ...{ size: 1, mouth: new Vector3(), forward: new Vector3(0, 1, 0), right: new Vector3(1, 0, 0), up: new Vector3(0, 0, 1) },
  ...{ velocity: new Vector3(), herding: false, point: new Vector3(0, 0, 12), open: 0, gate: new Vector3(), throat: new Vector3() },
  ...{ wide: 1, ahead: 1, grab: 0, sure: false, left: 0, steady: 1, onEat() {} },
});

/** you at a place, looking along +y, and a group around you or beside you */
function stage(where, { species = 'humpback', count = 4, from = at(60, 60, 60), seed = 5 } = {}) {
  const { body } = where;
  const heard = [];
  const scene = createScene(where.world, { answer() {}, join() {}, leave() {}, chat() {}, breathe() {}, sign() {} });
  scene.events.splash = (animal, planet, { isIn, speed }) => heard.push({ at: scene.time, isIn, speed });
  scene.planet = body;
  const player = createGhost('humpback');
  player.position.copy(at(0, 0, 60));
  const home = { position: body.position, radius: body.radius, body };
  const group = createGroup({ species, count, home, seed });
  group.centre.copy(from);
  group.goal.copy(from).add(new Vector3(0, 60, 0));
  settle(group);
  return { scene, player, group, heard };
}
/** you swim at a height that height(seconds) tells, straight ahead round the world */
async function swim(where, { scene, player, group }, seconds, height, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    const goal = height(t);
    up.copy(player.position).normalize();
    const climb = Math.max(-0.6, Math.min(0.6, (goal - heightOf(player)) / 25));
    spinBody(player, 0, (climb - player.forward.dot(up)) * 2 * DT, 0);
    player.speed = 26;
    player.position.addScaledVector(player.forward, player.speed * DT);
    player.position.setLength(R + heightOf(player) + (goal - heightOf(player)) * DT);
    player.axes?.();
    scene.eye.copy(player.position).addScaledVector(player.forward, -22);
    await where.update(scene.eye, DT);
    scene.follow(DT, player, null);
    updateGroup(group, DT, scene);
    each(t);
  }
}
/** the least room that anybody has below itself, down to the floor */
const leastRoom = ({ members }, { world, body }) => Math.min(...members.map((m) => world.clearance(m.body.position, body) - m.body.depth));

test('whoever swims with you dives with you and comes up with you, and nobody gets into the floor', async () => {
  for (const species of ['humpback', 'dolphin', 'orca']) {
    const s = stage(pond, { species, from: at(20, -10, 62) });
    attend(s.group, 'follow', 600);
    s.group.until = Infinity;
    let least = Infinity;
    const watch = () => (least = Math.min(least, leastRoom(s.group, pond)));
    await swim(pond, s, 10, () => 40, watch);
    await swim(pond, s, 30, () => -DEEP + 25, watch);
    const down = s.group.members.map((m) => heightOf(m.body));
    assert.ok(
      down.every((height) => height < -30),
      `${species}: ${down.map((h) => h.toFixed(0))}`,
    );
    assert.ok(least > -0.5, `${species}: ${least.toFixed(1)} units over the floor`);
    assert.equal(s.heard.filter(({ isIn }) => isIn).length >= s.group.members.length, true, `${species}: ${s.heard.length} splashes`);
    await swim(pond, s, 30, () => 70);
    const above = s.group.members.map((m) => heightOf(m.body));
    assert.ok(
      above.every((height) => height > 5),
      `${species}: ${above.map((h) => h.toFixed(0))}`,
    );
  }
});

test('wild groups at a sea dive now and then, leap out again, and are above it most of the time', async () => {
  let [dives, leaps, below, looks] = [0, 0, 0, 0];
  for (const [i, species] of ['humpback', 'orca', 'dolphin', 'manta'].entries()) {
    const { scene, player, group, heard } = stage(pond, { species, count: 3, seed: 11 + i });
    let least = Infinity;
    for (let t = 0; t < 420; t += DT) {
      group.restless = 1e9; // it lives for itself
      // you swim along beside it, high above the water
      player.position.copy(group.centre).setLength(R + 90);
      player.position.x += 200;
      scene.eye.copy(player.position);
      if (Math.round(t / DT) % 4 === 0) await pond.update(scene.eye, DT * 4);
      scene.follow(DT, player, null);
      updateGroup(group, DT, scene);
      least = Math.min(least, leastRoom(group, pond));
      looks++;
      if (heightOf(group.members[0].body) < 0) below++;
    }
    const ins = heard.filter(({ isIn }) => isIn).length;
    dives += ins;
    leaps += heard.filter(({ isIn, speed }) => !isIn && speed > 0.25 * group.dash).length;
    assert.ok(least > -0.5, `${species}: ${least.toFixed(1)} units over the floor`);
  }
  assert.ok(dives >= 12 && leaps >= 4, `${dives} times somebody went in, ${leaps} leaps`);
  assert.ok(below / looks > 0.05 && below / looks < 0.6, `${((below / looks) * 100).toFixed(0)} % of the time below`);
});

test('only those that breach in nature leap out of a sea, and nobody races on in its sleep after a leap', async () => {
  /** how often of 100 times a group that is down there comes up with a leap */
  function leapsOf(species) {
    const { scene, group } = stage(pond, { species, from: at(0, 0, -60) });
    let [ups, leaps] = [0, 0];
    while (ups < 100) {
      Object.assign(group, { mood: 'travel', shape: 'loose', restless: 1e9, dives: true, leaps: false });
      chooseGoal(group, scene);
      if (group.dives) continue;
      ups++;
      if (group.leaps) leaps++;
    }
    return leaps;
  }
  for (const species of ['narwhal', 'whaleshark', 'hammerhead']) assert.equal(leapsOf(species), 0, species);
  for (const species of ['humpback', 'orca', 'dolphin', 'spermwhale', 'manta']) assert.equal(leapsOf(species), 100, species);
  assert.ok(leapsOf('bluewhale') < 40, 'a blue whale does it seldom');
  // sperm whales fall asleep on their way up
  const { scene, player, group } = stage(pond, { species: 'spermwhale', from: at(0, 0, -20) });
  scene.follow(DT, player, null);
  Object.assign(group, { restless: 1e9, leaps: true, speed: group.cruise });
  begin(group, 'rest', 60);
  chooseGoal(group, scene);
  assert.equal(group.shape, 'upright');
  for (let t = 0; t < 12; t += DT) updateGroup(group, DT, scene);
  assert.ok(
    group.speed < group.cruise * 0.3,
    `asleep they swim ${group.speed.toFixed(1)} units a second, usually ${group.cruise.toFixed(1)}`,
  );
});

test('whoever eats or sleeps below the ice does so down there, and does not make for a place above it', async () => {
  const icy = await openWorld('ice', () => -DEEP);
  for (const [species, mood] of [
    ['spermwhale', 'feed'],
    ['spermwhale', 'rest'],
    ['hammerhead', 'feed'],
    ['narwhal', 'feed'],
  ]) {
    const { scene, group } = stage(icy, { species, from: at(0, 0, -80) });
    Object.assign(group, { restless: 1e9, dives: true });
    begin(group, mood, 60);
    chooseGoal(group, scene);
    const high = group.goal.length() - R;
    assert.ok(
      high < icy.body.roof && high > -DEEP,
      `${species} ${group.shape}: ${high.toFixed(0)}, the ice begins at ${icy.body.roof.toFixed(0)}`,
    );
  }
});

test('whoever swims with you comes through the hole in the ice after you, and out again', async () => {
  const icy = await openWorld('ice', () => -DEEP);
  const { body } = icy;
  const { ice } = body;
  const s = stage(icy, { species: 'orca', count: 3, from: at(24, -14, 62) });
  const { scene, player, group } = s;
  attend(group, 'follow', 900);
  group.until = Infinity;
  const middle = new Vector3();
  const sidesOf = () => group.members.map((m) => Math.sign(heightOf(m.body) - (heightOf(m.body) > body.roof / 2 ? 0 : body.roof)));
  /** you are over the hole or below it, and rise or sink there. The world turns, and the hole with it */
  async function hover(seconds, from, to) {
    for (let t = 0; t < seconds; t += DT) {
      ice.stir(middle.copy(player.position), 0, 8, DT); // it stays open
      body.own.outward(middle.copy(ice.holes[0].at)).normalize();
      player.position.copy(middle).multiplyScalar(R + from + (to - from) * Math.min(1, t / 3));
      player.axes?.();
      scene.eye.copy(player.position);
      await icy.update(scene.eye, DT);
      ice.holes[0].age = Math.min(ice.holes[0].age, 20);
      scene.follow(DT, player, null);
      updateGroup(group, DT, scene);
    }
  }
  ice.open(at(0, 0), 20);
  await hover(4, 45, 45);
  assert.deepEqual(sidesOf(), [1, 1, 1], 'above the ice');
  await hover(24, 45, -85);
  assert.deepEqual(sidesOf(), [-1, -1, -1], `below it: ${group.members.map((m) => heightOf(m.body).toFixed(0))}`);
  for (const m of group.members) assert.ok(icy.world.headroom(m.body.position, body) > 0 && icy.world.clearance(m.body.position, body) > 0);
  await hover(24, -85, 45);
  assert.deepEqual(sidesOf(), [1, 1, 1], `above it again: ${group.members.map((m) => heightOf(m.body).toFixed(0))}`);
});

test('food and schools of fish stand in the sea while you are in there, and over it when you have come out', async () => {
  const { world, body } = pond;
  const swarms = createSwarms(world, new Group());
  swarms.setPrey({ krill: 1 }, 1);
  const shoals = createShoals(world, new Group());
  const eye = at(0, 0, 80);
  const hunter = onlooker();
  const live = async (seconds, height) => {
    for (let t = 0; t < seconds; t += DT) {
      eye.setLength(R + height);
      hunter.mouth.copy(eye);
      if (Math.round(t / DT) % 5 === 0) await pond.update(eye, DT * 5);
      swarms.update(DT, eye, hunter);
      shoals.update(DT, eye, []);
    }
  };
  const homes = () => [
    ...swarms.list.filter(({ left }) => left).map(({ center, radius }) => ({ what: 'food', at: center, radius })),
    ...shoals.list.filter(({ place }) => place).map(({ kind, centre, radius }) => ({ what: kind, at: centre, radius })),
  ];
  const heightAt = (p) => p.length() - R;
  await live(3, 80);
  assert.ok(homes().length > 8 && homes().every((home) => heightAt(home.at) > 0));
  // a leap into the water and out again changes nothing
  const before = swarms.list.map(({ center }) => center.clone());
  await live(1, -40);
  await live(1, 40);
  assert.ok(swarms.list.every(({ center }, i) => center.distanceTo(before[i]) < 1));
  for (let i = 0; i < 6; i++) {
    await live(i ? 15 : 6, -45);
    const inThere = homes();
    assert.ok(inThere.length > 8, `only ${inThere.length}`);
    for (const { what, at: p, radius } of inThere) {
      const [height, low] = [heightAt(p), body.floor(p)];
      assert.ok(
        height < 0 && height > low,
        `${what} at ${height.toFixed(0)}, the floor is at ${low.toFixed(0)}, ${radius.toFixed(0)} wide`,
      );
    }
  }
  await live(6, 60);
  assert.ok(homes().length > 8 && homes().every((home) => heightAt(home.at) > 0), 'and over it again');
  swarms.dispose();
  shoals.dispose();
});

test('the world turns, and the food in its sea goes along: no hill grows through it', async () => {
  // four times as steep as in the pond, and the world does not stand still
  const sea = await openWorld('ocean', (x, y) => -95 + 65 * Math.sin(x / 90) * Math.cos(y / 110));
  const { world, body } = sea;
  const swarms = createSwarms(world, new Group());
  swarms.setPrey({ krill: 1 }, 1);
  const hunter = onlooker();
  const eye = hunter.mouth.copy(at(-140, 0, -50));
  const overFloor = ({ center }) => center.length() - R - body.floor(center);
  const live = async (seconds) => {
    for (let t = 0; t < seconds; t += DT) {
      if (Math.round(t / DT) % 5 === 0) await sea.update(eye, DT * 5);
      swarms.update(DT, eye, hunter);
    }
  };
  await live(4);
  const before = swarms.list.map((swarm) => ({ swarm, born: swarm.born, high: overFloor(swarm) }));
  assert.ok(before.length > 8 && before.every(({ high }) => high > 10));
  const { center } = swarms.nearest(eye);
  const was = center.clone();
  await live(60);
  assert.ok(center.distanceTo(was) > 120, `it has turned by ${center.distanceTo(was).toFixed(0)} units`);
  for (const { swarm, born, high } of before) {
    assert.equal(swarm.born, born, 'still the same swarm');
    assert.ok(Math.abs(overFloor(swarm) - high) < 4, `${high.toFixed(0)} units over the floor, and then ${overFloor(swarm).toFixed(0)}`);
  }
  // those that are seen one by one drift along, nobody has to swim after its swarm. By now it may have drifted out of sight, so the eye goes where it is
  eye.copy(center);
  await live(4);
  const { n, mx, my, mz } = swarms.singlesOf('krill').wild.crowd;
  assert.ok(n > 100, `only ${n} are seen one by one`);
  let pace = 0;
  for (let i = 0; i < n; i++) pace += Math.hypot(mx[i], my[i], mz[i]) / n;
  assert.ok(pace < 1.5, `they swim ${pace.toFixed(1)} units a second`);
  swarms.dispose();
});

test('schools of fish swim between the floor and the surface, and round an island', async () => {
  const sea = await openWorld('ocean', (x, y) => -55 + 95 * Math.sin(x / 130) * Math.cos(y / 150));
  const { world, body } = sea;
  const shoals = createShoals(world, new Group());
  for (const shoal of shoals.list) shoal.seen = 0; // only their middles
  const eye = at(-204, 0, -70);
  let [looks, islands] = [0, 0];
  for (let t = 0; t < 150; t += DT) {
    if (Math.round(t / DT) % 5 === 0) await sea.update(eye, DT * 5);
    shoals.update(DT, eye, []);
    if (t < 6 || Math.round(t / DT) % 10) continue;
    for (const { kind, centre, place, shown } of shoals.list) {
      if (!place || shown < 1) continue;
      const [height, low] = [centre.length() - R, body.floor(centre)];
      looks++;
      assert.ok(height < 0 && height > low, `${t.toFixed(0)} s: ${kind} at ${height.toFixed(0)}, the floor is at ${low.toFixed(0)}`);
      if (centre.distanceTo(eye) < 520 && body.floor(up.copy(centre).addScaledVector(eye, -1).multiplyScalar(0.5).add(eye)) > 0) islands++;
    }
  }
  assert.ok(looks > 5000 && islands > 50, `${looks} looks, ${islands} times there was an island between you and them`);
  shoals.dispose();
});

test('a calf is never in the floor on which its mother lies, nor in the ice under which she swims', async () => {
  const icy = await openWorld('ice', () => -DEEP);
  const calf = createGhost('humpback', { scale: 0.35 });
  const { depth } = calf;
  for (const [where, height] of [
    [pond, -DEEP - 6],
    [pond, 40],
    [icy, -DEEP - 6],
    [icy, -44],
  ]) {
    calf.position.copy(at(12, 20, height));
    await where.update(at(12, 20, height + 20), DT);
    lift(calf, where.body, where.world);
    const now = heightOf(calf);
    assert.ok(where.world.exactRoom(calf.position, where.body) >= depth - 0.01, `${height}: ${now.toFixed(1)}`);
    assert.ok(where.world.headroom(calf.position, where.body) >= depth - 0.01, `${height}: ${now.toFixed(1)} below the ice`);
    if (height === 40) assert.ok(Math.abs(now - 40) < 1e-6, 'in the open nobody touches it');
  }
});

test('a calf holds its breath in a sea, as everybody else does', () => {
  const { scene } = stage(pond);
  const blows = [];
  const audio = { blow: () => blows.push('heard') };
  const effects = { blow: () => blows.push('seen') };
  const { young } = createVoices({ world: pond.world, scene, groups: [], effects, audio, chance: createRandom(3) });
  const calf = createGhost('humpback', { scale: 0.35 });
  scene.follow(DT, calf, null);
  camera.position.copy(at(30, 0, 0));
  young.onBreath(Object.assign(calf, { position: at(0, 0, -40) }));
  assert.deepEqual(blows, [], '40 units below the surface');
  young.onBreath(Object.assign(calf, { position: at(0, 0, 12) }));
  assert.deepEqual(blows, ['seen', 'heard']);
});

test('a calf that comes of age down in a sea makes no splash at its surface', () => {
  const { scene, player, heard } = stage(pond);
  scene.follow(DT, Object.assign(player, { position: at(0, 0, -60) }), null);
  const groups = [];
  const kin = createKin({ scene, groups, voices: { ring() {}, sound() {} }, lengthOf: ({ length }) => length });
  kin.farewell(Object.assign(createGhost('humpback', { scale: 0.8 }), { position: at(9, 0, -60) }));
  for (let i = 0; i < 30; i++) {
    scene.follow(DT, player, null);
    updateGroup(groups[0], DT, scene);
  }
  assert.deepEqual(heard, []);
});

test('close to the ground everybody sinks equally softly at 30, 60 and 144 pictures a second', () => {
  const planet = { position: new Vector3(), radius: R };
  const world = { altitude: (p) => p.length() - R };
  const down = new Vector3(0, -10, 0);
  const [slow, usual, fast] = [30, 60, 144].map((fps) => {
    const member = { body: { position: new Vector3(0, R + 14, 0), depth: 1.36 }, velocity: new Vector3() };
    for (let i = 0; i < 4 * fps; i++) {
      member.velocity.lerp(down, 1 - Math.exp(-2.4 / fps)); // it would like to get down there
      member.body.position.addScaledVector(member.velocity, 1 / fps);
      keepOff(member, planet, world, 1 / fps, false);
    }
    return heightOf(member.body);
  });
  assert.ok(
    Math.abs(slow - usual) < 0.8 && Math.abs(fast - usual) < 0.8,
    `${[slow, usual, fast].map((h) => h.toFixed(1))} units after 4 s`,
  );
});
