// Where everybody lives, how the nomads travel, and how quiet it is out there. The whole of life/life.js runs here, only without a picture
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceClock } from './bodies.mjs';
import { v3 } from '../src/core/math.js';
import { createRandom } from '../src/core/random.js';
import { SPECIES, SPECIES_IDS } from '../src/data/species.js';
import { createEndless, VOYAGES } from '../src/data/voyages.js';
import { worldOf } from './standins.mjs';

const { attend } = await import('../src/life/groups.js');
const { pickMood } = await import('../src/life/groups/moods.js');
const { createLife } = await import('../src/life/life.js');
const { homesIn, suits } = await import('../src/life/homes.js');
const { SOCIAL } = await import('../src/life/social.js');
const { createGhost } = await import('../src/life/steering.js');
const { camera } = await import('../src/render/stage.js');

const DT = 1 / 20;
const nothing = new Proxy({}, { get: () => () => 0 });
/** you hover over a world and look along the ground */
function visit(voyage, id, { me = 'humpback', awake = true } = {}) {
  const world = worldOf(voyage, awake);
  const voices = [];
  const audio = {
    voice: (species, kind, { calf, distance }) => voices.push({ species, kind, calf, distance, at: s.time }),
    blow() {},
    chimes() {},
  };
  const life = createLife(world, nothing, audio);
  const player = createGhost(me);
  const s = { world, life, player, voices, time: 0 };
  s.goTo = (where) => {
    const body = world.bodies.find((b) => b.id === where);
    player.position.copy(body.position).add(v3(0, body.radius + 160, 0));
    s.at = body;
  };
  s.run = (seconds, each) => {
    const { player } = s; // you may have become somebody else
    for (let i = 0; i < seconds / DT; i++) {
      s.time += DT;
      advanceClock(DT);
      camera.position.copy(player.position).addScaledVector(player.forward, -20);
      camera.lookAt(player.position);
      camera.updateMatrixWorld();
      life.update(DT, player);
      each?.(s.time);
    }
  };
  s.goTo(id);
  life.setPlayer(player);
  return s;
}

const endless = Array.from({ length: 60 }, (_, i) => createEndless(i * 37 + 1));
test('everybody lives where its kind belongs, and nomads have a way of several worlds', () => {
  for (const voyage of [...Object.values(VOYAGES), ...endless]) {
    const homes = homesIn(voyage.homes, voyage.bodies);
    const body = (id) => voyage.bodies.find((b) => b.id === id);
    const title = voyage.name;
    let strangers = 0;
    for (const species of SPECIES_IDS) {
      const { life } = SOCIAL[species];
      assert.equal(Array.isArray(homes[species]), life === 'nomad', `${title}: ${species}`);
      if (life === 'nomad') {
        assert.ok(homes[species].length >= 3, `${title}: ${species} has only ${homes[species].length} worlds`);
        // in a small sky it also passes by worlds that it does not care for
        const enough = voyage.bodies.filter((b) => suits(species, b) > 0).length >= 3;
        for (const id of homes[species]) assert.ok(!enough || suits(species, body(id)) > 0, `${title}: ${species} at ${id}`);
      } else if (body(homes[species]) && !suits(species, body(homes[species]))) strangers++;
    }
    assert.ok(strangers <= 1, `${title}: ${strangers} kinds live in the wrong place`);
  }
});

test('nomads travel from world to world, residents stay at home', () => {
  const s = visit(VOYAGES.cetus, 'tauCeti');
  const { groups } = s.life;
  const seen = new Map(groups.map((g) => [g, new Set()]));
  const where = (g) => s.world.nearest(g.centre);
  let open = 0;
  let steps = 0;
  s.run(1500, () => {
    if (++steps % 40) return;
    for (const g of groups) {
      if (g.far < 3000) continue;
      const body = where(g);
      if (g.centre.distanceTo(body.position) < body.radius * 1.6 + 800) seen.get(g)?.add(body.id);
      else if (g.route) open++;
    }
  });
  for (const [g, worlds] of seen) {
    if (g.route) assert.ok(worlds.size >= 2, `${g.id} has only been at ${[...worlds]}`);
    else if (g.own?.body) assert.deepEqual([...worlds], [g.own.body.id], g.id);
  }
  assert.ok(open > 50, 'nobody was ever under way in open space');
});

test('they spend their time the way their day says, and never do the same twice in a row', () => {
  for (const species of SPECIES_IDS) {
    const social = SOCIAL[species];
    const group = { social, random: createRandom(5), home: {}, members: [1, 2], mood: '' };
    const spent = Object.fromEntries(Object.keys(social.day).map((mood) => [mood, 0]));
    let all = 0;
    for (let i = 0; i < 4000; i++) {
      const mood = pickMood(/** @type {any} */ (group));
      assert.notEqual(mood, group.mood);
      const seconds = group.random.span(...social.spell[mood]);
      spent[mood] += seconds;
      all += seconds;
      group.mood = mood;
    }
    for (const mood in spent) assert.ok(Math.abs(spent[mood] / all - social.day[mood]) < 0.03, `${species}: ${mood} ${spent[mood] / all}`);
  }
});

test('it is quiet out there: conversations are rare, and one of them at a time', () => {
  for (const id of ['diphda', 'batenKaitos']) {
    const s = visit(VOYAGES.cetus, id, { me: 'dolphin' });
    s.run(900);
    const heard = s.voices.filter((v) => !v.calf && v.kind !== 'answer');
    // calls less than 7 s apart belong together, and the phrases of a song even with a pause of 13
    let talks = 0;
    let last = -Infinity;
    for (const { at, kind } of heard) {
      if (at - last > (kind === 'song' ? 13 : 7)) talks++;
      last = at;
    }
    assert.ok(talks >= 3, `${id}: only ${talks} conversations in 15 minutes`);
    assert.ok(talks <= 30, `${id}: ${talks} conversations in 15 minutes`);
    for (let i = 1; i < heard.length; i++) {
      const [a, b] = [heard[i - 1], heard[i]];
      assert.ok(
        a.species === b.species || b.at - a.at > 14,
        `${id}: ${b.species} interrupts ${a.species} after ${(b.at - a.at).toFixed(1)} s`,
      );
    }
    for (const { species } of heard) assert.notEqual(SPECIES[species].voice, 'none');
  }
});

test('friends have to get to know you again when you have become another animal', () => {
  const s = visit(VOYAGES.cetus, 'diphda');
  const dolphins = s.life.groups.find(({ species }) => species === 'dolphin');
  dolphins.centre.copy(s.player.position).x += 60;
  dolphins.members.forEach(({ body }) => body.position.copy(dolphins.centre));
  s.run(0.1);
  attend(dolphins, 'follow', Infinity);
  dolphins.until = 1e9;
  s.run(5);
  assert.equal(dolphins.mood, 'follow');
  const orca = createGhost('orca');
  orca.position.copy(s.player.position);
  s.player = orca;
  s.life.setPlayer(orca);
  assert.notEqual(dolphins.mood, 'follow');
  dolphins.restless = 0;
  s.run(120, () => assert.ok(!['curious', 'follow'].includes(dolphins.mood), 'dolphins come to an orca as if they knew it'));
});

test('one call, one answer, now and then a second one', () => {
  const s = visit(VOYAGES.cetus, 'diphda');
  s.run(60);
  const counts = [];
  s.life.on('answer', () => counts[counts.length - 1]++);
  for (let i = 0; i < 24; i++) {
    counts.push(0);
    s.life.hear({ from: s.player.position, species: 'humpback', kind: 'call' });
    s.run(12);
  }
  const total = counts.reduce((a, b) => a + b, 0);
  assert.ok(Math.max(...counts) <= 2, `answers to each call: ${counts}`);
  assert.ok(total >= 12, `answers to each call: ${counts}`);
});

test('mothers are cows, families of sperm whales have no bulls, and those who travel alone are bulls', () => {
  let mixed = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { groups } = visit(createEndless(seed), createEndless(seed).main[0]).life;
    for (const { species, members } of groups) {
      const { length, males } = SPECIES[species];
      for (const { body, calf } of members) {
        assert.ok(!calf || !body.bull, `${species}: a bull with a calf`);
        const usual = length * ((body.bull && males.longer) || 1);
        assert.ok(Math.abs(body.length / usual - 1) < 0.09, `${species}: ${body.length.toFixed(1)} units long`);
      }
      const bulls = members.filter(({ body }) => body.bull).length;
      if (species === 'spermwhale') assert.equal(bulls, members.length > 1 ? 0 : 1);
      if (species === 'orca' && bulls && bulls < members.length) mixed++;
    }
  }
  assert.ok(mixed > 0, 'bulls and cows of the orcas never swim together');
});
