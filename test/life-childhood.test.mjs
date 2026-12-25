// How a calf grows up, from its birth until it leaves or stays: its size, what it does at which age, what becomes of it, and that nothing of it ever
// happens before your eyes. The whole of life/life.js runs here, only without a picture.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { CHILDHOOD } from '../src/config.js';
import { store } from '../src/core/store.js';
import { familyOf, SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { texts } from '../src/data/texts.js';
import { VOYAGES } from '../src/data/voyages.js';
import { createChildhood } from '../src/play/rules/childhood.js';
import { saveVoyage, state, takeIn } from '../src/play/state.js';
import { advanceClock, between, createAnimal } from './bodies.mjs';
import { worldOf } from './standins.mjs';

const { createLife } = await import('../src/life/life.js');
const { createCalf } = await import('../src/life/calf.js');
const { shareAt, temperAt, WEANED } = await import('../src/life/calf/growing.js');
const { attend } = await import('../src/life/groups.js');
const { SOCIAL } = await import('../src/life/social.js');
const { createGhost, spinBody } = await import('../src/life/steering.js');
const { camera } = await import('../src/render/stage.js');

const MOTHERS = SPECIES_IDS.filter((id) => SOCIAL[id].calf);
const DT = 1 / 30;
const nothing = new Proxy({}, { get: () => () => 0 });

test('every kind that has young says how large they are and what becomes of them', () => {
  for (const id of SPECIES_IDS) {
    const { young, grown } = SPECIES[id];
    const { calf } = SOCIAL[id];
    assert.equal(!!young, !!calf, id);
    if (!calf) continue;
    assert.ok(young < grown && grown < 1, `${id}: ${young} to ${grown}`);
    assert.ok(['all', 'sons', 'none'].includes(calf.leaves), id);
    assert.ok(calf.places.flank, `${id} has no place at its mother's side`);
  }
  // your calf swims beside its mother, so you are a cow. Only a narwhal may look like a bull, for a few cows have a tusk
  for (const id of MOTHERS)
    if (id !== 'narwhal') assert.ok(!createAnimal(id, { seed: SPECIES[id].seed, detail: 'low' }).bull, `${id} is a bull`);
});

test('a calf grows a little every second and never jumps, and slowly goes on when its childhood is over', () => {
  for (const id of MOTHERS) {
    const { young, grown, length } = SPECIES[id];
    const body = createAnimal(id, { age: 'calf', detail: 'low' });
    const slim = body.girth / body.length;
    const calf = createCalf(createGhost(id), body, { age: 0 });
    assert.ok(Math.abs(body.length - young * length) < 1e-9, `${id} is born ${body.length / length} long`);
    let last = body.length;
    for (let s = 1; s <= CHILDHOOD; s++) {
      calf.grow(s / CHILDHOOD);
      const more = body.length / last - 1;
      assert.ok(more > 0 && more < 0.001, `${id} after ${s} s: ${more}`);
      last = body.length;
    }
    assert.ok(Math.abs(last - grown * length) < 1e-9, `${id} is weaned ${last / length} long`);
    assert.ok(
      Math.abs(body.girth / body.length - slim) < 1e-9 && Math.abs(body.mesh.scale.x - grown) < 1e-9,
      `${id}: its body does not fit`,
    );
    for (let age = 1; age < 9; age += 0.01)
      assert.ok(shareAt(id, age + 0.01) > shareAt(id, age) && shareAt(id, age) < 1, `${id} at ${age}`);
  }
});

test('its temper changes softly, without a step', () => {
  const steps = Array.from({ length: 1001 }, (_, i) => temperAt(i / 1000));
  for (const name of Object.keys(steps[0])) {
    const all = steps.map((temper) => temper[name]);
    const range = Math.max(...all) - Math.min(...all);
    for (let i = 1; i < all.length; i++) assert.ok(Math.abs(all[i] - all[i - 1]) < 0.02 * range, `${name} at ${i / 1000}`);
  }
});

/** a mother who swims calmly, eats every now and then and rolls over, with a calf that stays at one age. Returns what it has done */
function watch(species, age, seconds) {
  const mother = createGhost(species);
  const done = { drinks: 0, breaths: 0, bites: 0, first: 0, play: 0, far: 0 };
  const calf = createCalf(mother, createGhost(species, { age: 'calf' }), {
    seed: 7,
    age,
    onBreath: () => done.breaths++,
    onBite(_, isFirst) {
      done.bites++;
      if (isFirst) done.first++;
    },
  });
  let last = '';
  let beside = 0;
  for (let i = 0; i < seconds / DT; i++) {
    const t = i * DT;
    mother.speed = 40;
    mother.gape = t % 40 < 2 ? 1 : 0;
    spinBody(mother, 0.2 * Math.sin(t * 0.2) * DT, 0, 0);
    mother.swim(DT);
    mother.position.addScaledVector(mother.forward, mother.speed * DT);
    calf.update(DT);
    if (calf.mode === 'drink' && last !== 'drink') done.drinks++;
    if (calf.mode === 'play') done.play += DT / seconds;
    if (calf.mode === 'beside') [done.far, beside] = [done.far + calf.gap / mother.length, beside + 1];
    last = calf.mode;
  }
  done.far /= beside;
  return done;
}
test('a newborn drinks and breathes often and stays close, later it plays and eats, and in the end it does not drink any more', () => {
  for (const id of MOTHERS) {
    const [small, half, large] = [0.03, 0.6, 0.97].map((age) => watch(id, age, 1200));
    const all = `${id}: ${JSON.stringify([small, half, large])}`;
    assert.ok(small.drinks > 1.3 * half.drinks && half.drinks > 0 && large.drinks === 0, all);
    assert.ok(small.breaths > 1.5 * half.breaths && half.breaths > large.breaths, all);
    assert.ok(half.play > 2 * small.play && small.play > 0 && large.play > 0, all);
    assert.ok(small.far < half.far && half.far < large.far && large.far < 1, all);
    assert.deepEqual([small.bites, half.first, large.first], [0, 0, 0], all);
    assert.ok(half.bites > 5 && large.bites > half.bites, all);
  }
  assert.ok(WEANED < 1);
});

test('the first meal is news, once in its life', () => {
  const { bites, first } = watch('humpback', 0.455, 400);
  assert.ok(bites > 1 && first === 1, `${bites} bites, ${first} times the first one`);
});

test('whether it copies a roll of its mother or only watches, in the end it lies as she does', () => {
  for (const age of [0, 0.3, 1]) {
    const mother = createGhost('orca');
    const calf = createCalf(mother, createGhost('orca', { age: 'calf' }), { seed: 3, age });
    let copied = 0;
    const run = (seconds) => {
      for (let t = 0; t < seconds; t += DT) {
        const goal = calf.animal.turnedGoal;
        mother.swim(DT);
        calf.update(DT);
        if (calf.animal.turnedGoal !== goal) copied++;
      }
    };
    for (let k = 0; k < 30; k++) {
      // half a roll and back again, half a roll and on, or a whole one
      mother.turnOver(k % 3 === 2 ? 2 : 1, 1);
      run(2.5);
      if (k % 3 !== 2) mother.turnOver(1, k % 3 ? 1 : -1);
      run(4);
      assert.ok(Math.cos(calf.animal.turned) > 0.95, `at age ${age} it still lies turned by ${calf.animal.turned} after roll ${k}`);
    }
    if (age === 0) assert.ok(copied > 3 && copied < 30, `a newborn copied ${copied} times`);
    else assert.ok(copied > 20, `at age ${age} it only copied ${copied} times`);
  }
});

test('a calf never keeps lying askew: not if it comes into the world while its mother rolls, and not if she has only lain on her side', () => {
  for (const when of [0.3, 0.8, 1.4]) {
    const mother = createGhost('bluewhale');
    const run = (seconds, calf = null) => {
      for (let t = 0; t < seconds; t += DT) {
        mother.swim(DT);
        calf?.update(DT);
      }
    };
    mother.turnOver(2, 1);
    run(when);
    const calf = createCalf(mother, createGhost('bluewhale', { age: 'calf' }), { seed: 3, age: 0.05 });
    run(6, calf);
    assert.ok(Math.cos(calf.animal.turned) > 0.99, `begun ${when} s into a roll it lies turned by ${calf.animal.turned}`);
    for (let k = 0; k < 20; k++) {
      // to take a swarm she rolls on her side for some seconds
      mother.turnOver(0.5, 1);
      run(4, calf);
      mother.turnOver(0.5, -1);
      run(4, calf);
      assert.ok(Math.cos(calf.animal.turned) > 0.95, `she is upright again, and it lies turned by ${calf.animal.turned}`);
    }
  }
});

/* ---------------------------------------------------------------- the whole of it, in the sea */
const ahead = new Vector3();
/** You swim in wide bends and eat now and then, seen from behind. run(): haste says how many times faster your calf grows than it should */
async function swim(me, childhood) {
  const world = worldOf(VOYAGES.cetus);
  const voices = [];
  const audio = { voice: (species, kind, options) => voices.push({ species, kind, ...options }), blow() {} };
  const life = createLife(world, nothing, audio);
  const player = createAnimal(me, { seed: SPECIES[me].seed, detail: 'low' });
  const home = world.bodies.find((body) => body.id === 'tauCeti');
  player.position.copy(home.position);
  player.position.y += home.radius + 160;
  const s = { life, player, voices, time: 0, events: [], lookAway: false };
  for (const event of ['calf', 'join', 'leave']) life.on(event, ({ what, group }) => s.events.push({ event, what, group, at: s.time }));
  s.told = () => s.events.filter(({ event }) => event === 'calf').map(({ what }) => what);
  s.look = () => {
    const { view } = SPECIES[me];
    camera.position
      .copy(player.position)
      .addScaledVector(player.forward, -22 * view)
      .addScaledVector(player.up, 5.2 * view);
    camera.up.copy(player.up);
    ahead.copy(player.position).addScaledVector(player.up, 1.5 * view);
    if (s.lookAway) ahead.copy(camera.position).add(player.right);
    camera.lookAt(ahead);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  };
  s.run = (seconds, { haste = 1, each = null } = {}) => {
    for (let t = 0; t < seconds; t += DT) {
      s.time += DT;
      advanceClock(DT);
      player.speed = 40;
      player.gape = s.time % 20 < 2 ? 1 : 0;
      const yaw = 0.25 * Math.sin(s.time * 0.2);
      spinBody(player, yaw * DT, 0.1 * Math.sin(s.time * 0.13) * DT, 0);
      player.swim(DT, { yaw });
      player.position.addScaledVector(player.forward, player.speed * DT);
      player.place();
      // the picture of the last moment is what you see while this one is worked out
      life.raise(DT * haste);
      life.update(DT, player);
      each?.();
      s.look();
    }
  };
  life.setPlayer(player, childhood);
  s.look();
  return s;
}
const farFrom = (s, body) => body.position.distanceTo(s.player.position) / s.player.length;

const ray = new Raycaster();
const spot = new Vector3();
/** the share of a body that you can see: inside the picture and not behind its mother */
function seen(animal, mother) {
  const { position } = animal.mesh.geometry.attributes;
  const step = Math.max(1, Math.floor(position.count / 150));
  let count = 0;
  let open = 0;
  for (let i = 0; i < position.count; i += step) {
    count++;
    spot.fromBufferAttribute(position, i).applyMatrix4(animal.mesh.matrixWorld);
    const far = spot.distanceTo(camera.position);
    ray.set(camera.position, ahead.copy(spot).sub(camera.position).normalize());
    spot.project(camera);
    if (Math.abs(spot.x) > 1 || Math.abs(spot.y) > 1 || spot.z > 1) continue;
    if (!ray.intersectObject(mother.mesh).some(({ distance }) => distance < far)) open++;
  }
  return open / count;
}

test('what becomes of them: whoever leaves calls and swims off, whoever stays is still there, and the next one is born', async () => {
  for (const id of MOTHERS) {
    const s = await swim(id, { age: 0.999, number: 1 });
    const animal = s.life.calf;
    s.run(20, { haste: 1 });
    const { leaves } = SOCIAL[id].calf;
    const [what] = s.told();
    assert.equal(s.told().length, 1, `${id}: ${s.told()}`);
    if (leaves === 'all') assert.equal(what, 'leaves', id);
    if (leaves === 'none') assert.equal(what, 'stays', id);
    if (leaves === 'sons') assert.ok(['son', 'daughter'].includes(what), id);
    assert.equal(s.life.calf, null);
    assert.deepEqual(s.life.childhood, { age: 1, number: 1 });
    const isThere = () => s.life.groups.some((g) => g.members.some((m) => m.body === animal));
    assert.ok(isThere(), `${id}: it has vanished`);
    const calls = s.voices.filter(({ seed, kind, calf }) => seed === animal.seed && kind === 'call' && !calf);
    s.run(40);
    const far = farFrom(s, animal);
    const stays = what === 'stays' || what === 'daughter';
    assert.equal(s.life.with().includes(animal), stays, `${id}: ${what}`);
    if (stays) assert.ok(far < 4, `${id}: the one who stays is ${far} lengths away`);
    else assert.ok(far > 15 && calls.length >= 2, `${id}: the one who leaves is ${far} lengths away after ${calls.length} calls`);
    assert.ok(!s.events.some(({ event, group }) => event === 'leave' && group.species === id), `${id}: told twice`);
    s.run(60, { haste: 20 });
    assert.equal(s.told()[1], 'born', `${id}: ${s.told()}`);
    assert.equal(s.life.childhood.number, 2);
    assert.ok(Math.abs(s.life.calf.length / s.player.length - shareAt(id, s.life.childhood.age)) < 0.001, id);
    s.life.dispose();
  }
});

test('your young speak the dialect of your family, and every wild group has one that all its members share', async () => {
  const s = await swim('orca', { age: 0.6, number: 3 });
  const kin = s.life.groups.find((group) => group.kin).members.map(({ body }) => body.seed);
  assert.equal(kin.length, 2);
  for (let k = 0; k < 12; k++) {
    s.life.hear({ from: s.player.position, species: 'orca' });
    s.run(20);
  }
  for (const seeds of [[s.life.calf.seed], kin]) {
    const said = s.voices.filter(({ seed }) => seeds.includes(seed));
    assert.ok(said.length > 0, `nobody has heard ${seeds}`);
    assert.deepEqual([...new Set(said.map(({ pod }) => pod))], [familyOf(s.player.seed)]);
  }
  for (const { id, kin: isYours, members } of s.life.groups)
    if (!isYours) assert.equal(new Set(members.map(({ body }) => (body.seed - 1) % 7)).size, 1, id);
});

test('whoever has rolled on its back beside you when it is grown gets up again by itself', async () => {
  for (const id of ['orca', 'humpback']) {
    const s = await swim(id, { age: 0.9995, number: 1 });
    const animal = s.life.calf;
    animal.turnOver(1, 1);
    s.run(12);
    assert.equal(s.told().length, 1, id);
    assert.ok(Math.cos(animal.turned) > 0.9, `${id}: it still lies turned by ${animal.turned}`);
    s.life.dispose();
  }
});

test('whoever is still saying goodbye when you become somebody else is a wild one like all the others', async () => {
  const s = await swim('humpback', { age: 0.9995, number: 1 });
  const { calf } = s.life;
  s.run(5);
  const group = s.life.groups.find(({ members }) => members.some(({ body }) => body === calf));
  assert.equal(group.mood, 'follow');
  s.life.setPlayer(createAnimal('manta', { detail: 'low' }));
  s.life.setPlayer(s.player, { age: 0.2, number: 2 });
  s.run(1);
  assert.equal(group.mood, 'travel');
  // it comes along once more, and this time its goodbye is news
  attend(group, 'follow', Infinity);
  s.run(1);
  group.until = 0;
  s.run(1);
  assert.equal(s.events.filter((e) => e.event === 'leave' && e.group === group).length, 1, 'it leaves without a word');
  s.life.dispose();
});

/** the open makes you faster and faster. This is about as fast as you get between the outer planets */
const FASTEST = 20000;
const raceAt = (s, speed) => () => s.player.position.addScaledVector(s.player.forward, speed * DT);
test('nobody says goodbye while you race through the open', async () => {
  for (const speed of [2000, FASTEST]) {
    const s = await swim('humpback', { age: 0.9999, number: 1 });
    s.run(5, { each: raceAt(s, speed) });
    assert.equal(s.life.childhood.age, 1);
    assert.equal(s.told().join(), '', `at ${speed} units a second`);
    assert.ok(s.life.calf, 'it is still at your side');
    s.run(1);
    assert.equal(s.told().join(), 'leaves');
    s.life.dispose();
  }
});

test('friends come along on the longest journey, also on a slow machine', async () => {
  const s = await swim('humpback', { age: 0.5, number: 1 });
  const friends = s.life.groups.find(({ species }) => species === 'dolphin');
  friends.centre.copy(s.player.position);
  friends.members.forEach(({ body }, i) => body.position.copy(s.player.position).addScaledVector(s.player.right, 20 + 4 * i));
  s.run(0.1);
  attend(friends, 'follow', Infinity);
  friends.until = 1e9;
  s.run(5);
  s.run(5, { each: raceAt(s, FASTEST) });
  s.run(0.1);
  assert.equal(s.events.filter(({ event }) => event === 'leave').length, 0, 'they have said goodbye');
  for (const { body } of friends.members) assert.ok(farFrom(s, body) < 4, `${farFrom(s, body)} lengths away`);
  s.life.dispose();
});

test('nobody is born and no body changes where you can see it', async () => {
  const mustBeHidden = (s, id) => {
    s.look(); // this is where the camera will be when the picture is drawn
    const open = seen(s.life.calf, s.player);
    assert.ok(open < 0.03, `${id}: ${(100 * open).toFixed(0)} % of it can be seen after ${s.time.toFixed(1)} s`);
    assert.ok(s.life.calf.mesh.visible, `${id}: it is still hidden`);
  };
  for (const id of MOTHERS) {
    const birth = await swim(id, { age: 1, number: 1 });
    birth.life.on('calf', () => mustBeHidden(birth, id));
    birth.run(25, { haste: 15 });
    assert.equal(birth.told().join(), 'born', id);
    birth.life.dispose();

    // it is about to outgrow its body
    const s = await swim(id, { age: 0.333, number: 1 });
    const before = new Vector3(); // where it was a moment ago, seen from you
    const place = new Vector3();
    let last = s.life.calf;
    let changes = 0;
    const each = () => {
      const { calf } = s.life;
      const moved = place.copy(calf.position).sub(s.player.position).distanceTo(before) / s.player.length;
      before.copy(place);
      if (calf === last) return;
      last = calf;
      changes++;
      mustBeHidden(s, id);
      assert.ok(moved < 0.05, `${id}: it has jumped by ${moved}`);
    };
    s.run(30, { each });
    s.lookAway = true;
    s.run(changes ? 0 : 0.2, { each });
    assert.equal(changes, 1, id);
    assert.equal(s.life.calf.youth, 0.5, id);
    s.life.dispose();
  }
});

test('your calf is as old as it was when you come back, and so are those who stayed', async () => {
  const s = await swim('orca', { age: 0.37, number: 4 });
  const { length } = s.player;
  const family = () => {
    const mine = s.life.with().filter(({ species, seed }) => species === 'orca' && seed !== s.player.seed);
    return mine.map((body) => +(body.length / length).toFixed(3));
  };
  s.run(2);
  const before = family();
  assert.equal(before.length, 3, `${before}`);
  assert.ok(before[0] > before[1] && before[1] > before[2] && before[2] > SPECIES.orca.grown, `${before}`);
  const kept = { ...s.life.childhood };
  const calf = s.life.calf.length;
  s.life.setPlayer(createAnimal('manta', { detail: 'low' }));
  assert.equal(s.life.calf, null);
  assert.equal(s.life.childhood, null);
  assert.deepEqual(family(), [], 'they are still there although you are a manta');
  s.life.setPlayer(s.player, kept);
  assert.ok(Math.abs(s.life.calf.length / calf - 1) < 1e-6);
  s.run(2);
  assert.deepEqual(family(), before);
});

test('those who stay come along when you jump, and are never told to leave', async () => {
  const s = await swim('orca', { age: 0.3, number: 4 });
  s.run(3);
  // never compare whole animals: to print how two of them differ takes all the memory there is
  const seeds = () =>
    s.life
      .with()
      .map(({ seed }) => seed)
      .sort()
      .join();
  const family = seeds();
  assert.equal(s.life.with().length, 3);
  s.player.position.x += 90000;
  s.run(3);
  assert.equal(seeds(), family);
  for (const body of s.life.with()) assert.ok(farFrom(s, body) < 5, `${farFrom(s, body)} lengths away`);
  assert.equal(s.events.map(({ event, what }) => `${event} ${what}`).join(), '');
});

test('a family does not swim through each other, whatever age the youngest has', async () => {
  let stamp = 0;
  for (const id of ['orca', 'spermwhale'])
    for (const age of [0.05, 0.5, 0.95]) {
      const s = await swim(id, { age, number: 5 });
      let [deepest, who, often, looks] = [0, '', 0, 0];
      s.run(6);
      s.run(60, {
        each() {
          if (++stamp % 12) return;
          const { calf } = s.life;
          const all = [s.player, ...s.life.with(), calf];
          let worst = 0;
          for (let i = 0; i < all.length; i++)
            for (let j = i + 1; j < all.length; j++) {
              if (all[i] === s.player && all[j] === calf) continue; // skin to skin, see life-calf.test.mjs
              const deep = -between(all[i], all[j], stamp, 0.02 * s.player.length).all / s.player.length;
              if (deep > worst) [worst, who] = [deep, deep > deepest ? `${i} and ${j} after ${s.time.toFixed(0)} s` : who];
            }
          looks++;
          if (worst > 0.012) often++;
          deepest = Math.max(deepest, worst);
        },
      });
      assert.ok(s.life.with().length >= 2, `${id} has no family`);
      assert.ok(deepest < 0.085, `${id} with a calf of age ${age}: ${deepest.toFixed(3)} deep, ${who}`);
      assert.ok(often / looks < 0.12, `${id} with a calf of age ${age}: in ${((100 * often) / looks).toFixed(0)} % of the time`);
      s.life.dispose();
    }
});

/* ---------------------------------------------------------------- what the game makes of it */
test('the game keeps how old your calf is, tells the great moments of its life, and takes an older one from a save file', () => {
  const news = [];
  const taken = [];
  const handlers = {};
  const life = {
    childhood: { age: 0.2, number: 1 },
    raise(dt) {
      if (life.childhood) life.childhood.age += dt / CHILDHOOD;
    },
    on: (event, handler) => (handlers[event] = handler),
    setPlayer(animal, childhood) {
      taken.push(childhood);
      life.childhood = { ...childhood };
    },
  };
  const you = { animal: { species: 'humpback' } };
  const rule = createChildhood({ flight: you, life, hud: { say: (line) => news.push(line) } });
  state.species = 'humpback';
  rule.restore();
  rule.step(0.01 * CHILDHOOD);
  saveVoyage();
  assert.deepEqual(store.get('calves'), { humpback: { age: 0.21, number: 1 } });
  rule.restore();
  assert.equal(taken.length, 0, 'nothing has come from outside');

  store.set('calves', { humpback: { age: 0.7, number: 2 }, orca: { age: 0.5, number: 1 } });
  takeIn();
  rule.restore();
  rule.restore();
  assert.deepEqual(taken, [{ age: 0.7, number: 2 }]);
  rule.step(0.01 * CHILDHOOD);
  saveVoyage();
  assert.deepEqual(store.get('calves'), { humpback: { age: 0.71, number: 2 }, orca: { age: 0.5, number: 1 } });

  for (const what of ['born', 'eats', 'leaves', 'stays', 'daughter', 'son']) handlers.calf({ what });
  assert.equal(news.length, 6);
  assert.ok(
    news.every((line) => typeof line === 'string' && line.length > 20 && !/[;\u2013\u2014]/.test(line)),
    news.join('\n'),
  );
  assert.deepEqual(
    [0, 0.2, 0.5, 0.9, 1].map(texts.hud.calf),
    ['newborn', 'still small', 'half grown', 'nearly grown', 'nearly grown'].map((words) => `Your calf, ${words}`),
  );

  // whoever has no calf keeps none
  life.childhood = null;
  state.species = 'manta';
  rule.step(1);
  rule.restore();
  saveVoyage();
  assert.equal(store.get('calves').manta, undefined);
});
