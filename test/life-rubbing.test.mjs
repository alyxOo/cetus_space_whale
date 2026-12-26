// Wild animals that rub on the ground now and then, as they do in the sea: who does it and where, that they really get down and up again, and not into the ground.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, planet, stage, world } from './sea.mjs';
import { attend, begin, settle, updateGroup } from '../src/life/groups.js';
import { SOCIAL } from '../src/life/social.js';

const RUBBERS = ['humpback', 'orca', 'hammerhead'];
/** gentle hills, 14 units from top to bottom */
const hill = ({ x, z }) => 7 * Math.sin(x / 70) * Math.cos(z / 90);
const over = (p, { position, radius, ground = () => 0 }) => p.distanceTo(position) - radius - ground(p);

/** A group over a world whose ground is made of this. Those who have ideas think of nothing but rubbing. each(member) hears of everybody in every step */
function live(species, ground, seconds, { height = 45, each = () => {} } = {}) {
  const { whims } = SOCIAL[species].own;
  SOCIAL[species].own.whims = ['rub'];
  Object.assign(world, { altitude: over, exactAltitude: over });
  Object.assign(planet, { stuff: 'sand', wake: 1, deep: 0, ground: hill, floor: hill }, ground);
  const s = stage(species, 'humpback', { count: 3 });
  const { group, scene, player } = s;
  group.centre.set(0, planet.radius + height, 0);
  group.goal.set(400, planet.radius, 400);
  begin(group, 'travel', 1e9);
  for (let t = 0; t < seconds; t += DT) {
    // you look on from above
    player.position.copy(group.centre).y += 170;
    scene.eye.copy(player.position);
    scene.follow(DT, player, null);
    updateGroup(group, DT, scene);
    for (const member of group.members) each(member, t);
  }
  SOCIAL[species].own.whims = whims;
  return s;
}

test('only those rub on a ground who do so in nature, and only one idea among others', () => {
  for (const [species, { own }] of Object.entries(SOCIAL)) {
    assert.equal(own.whims.includes('rub'), RUBBERS.includes(species), species);
    assert.ok(own.whims.filter((whim) => whim === 'rub').length <= own.whims.length / 4, species);
  }
});

for (const species of RUBBERS)
  test(`${species}: it leaves its group, lies on the ground for a while, rolls over there and comes back`, () => {
    const spells = [];
    let deepest = -Infinity; // of its belly, in body lengths
    const now = new Map();
    const { group } = live(species, {}, 420, {
      each(member, t) {
        const { body, rubs, whim } = member;
        const high = over(body.position, planet) / body.depth;
        deepest = Math.max(deepest, ((1 - high) * body.depth) / body.length);
        if (rubs > 0.9) {
          const spell = now.get(member) ?? { from: t, turned: 0 };
          now.set(member, spell);
          spell.lasts = t - spell.from;
          spell.turned = Math.max(spell.turned, Math.abs(Math.sin(body.turned / 2)));
        } else if (now.has(member) && rubs < 0.1) {
          spells.push(now.get(member));
          now.delete(member);
        }
        if (!whim.lasts && t > 40 && !rubs) assert.ok(high > 1.5, 'it still lies there although nobody thinks of it any more');
      },
    });
    assert.ok(spells.length > 3, `only ${spells.length} times`);
    const long = spells.map(({ lasts }) => lasts).sort((a, b) => a - b);
    assert.ok(long.at(-1) < 18 && long[long.length >> 1] > 4, `seconds: ${long.map((x) => x.toFixed(1)).join()}`);
    const most = Math.max(...spells.map(({ turned }) => turned));
    assert.ok(species === 'humpback' ? most > 0.95 : most > 0.3 && most < 0.95, `it rolls over by ${most.toFixed(2)}`);
    assert.ok(deepest < 0.07, `its belly was ${deepest.toFixed(3)} lengths deep in the sand`);
    assert.ok(group.members.length === 3);
  });

test('those who swim along with you get down to the ground as well', () => {
  for (const species of ['orca', 'hammerhead']) {
    const { whims } = SOCIAL[species].own;
    SOCIAL[species].own.whims = ['rub'];
    Object.assign(world, { altitude: over, exactAltitude: over });
    Object.assign(planet, { stuff: 'sand', wake: 1, deep: 0, ground: () => 0, floor: () => 0 });
    const { group, scene, player } = stage(species, 'humpback', { count: 2 });
    player.position.set(0, planet.radius + 45, 0);
    group.centre.set(25, planet.radius + 45, 0);
    settle(group);
    attend(group, 'follow', 1e9);
    group.until = Infinity;
    let [lowest, felt] = [Infinity, 0];
    for (let t = 0; t < 150; t += DT) {
      // straight on, always as high above the ground
      const { position, forward } = player;
      position.addScaledVector(forward, 12 * DT).setLength(planet.radius + 45);
      player.heading.setFromUnitVectors(player.up.clone().set(0, 1, 0), position.clone().normalize());
      player.axes();
      scene.eye.copy(position);
      scene.follow(DT, player, null);
      updateGroup(group, DT, scene);
      for (const { body, rubs } of group.members) {
        lowest = Math.min(lowest, over(body.position, planet) / body.depth);
        felt = Math.max(felt, rubs);
      }
    }
    SOCIAL[species].own.whims = whims;
    assert.ok(felt > 0.9 && lowest < 1.5, `${species}: no closer to the ground than ${lowest.toFixed(1)} half heights of its body`);
  }
});

test('whoever rubs on a beach gets up again where the water begins', () => {
  // stripes of land and sea, each 60 units wide. The surface of the sea counts as its ground
  const floor = ({ x, z }) => 30 * Math.sin((x + z) / 27);
  let [onLand, onWater] = [0, 0];
  for (const species of RUBBERS)
    live(species, { deep: 40, floor, ground: (p) => Math.max(0, floor(p)) }, 200, {
      each({ body, rubs }) {
        if (rubs < 0.9) return;
        if (floor(body.position) > 0) onLand += DT;
        else onWater += DT;
      },
    });
  assert.ok(onLand > 2, `on land they lie for ${onLand.toFixed(1)} s`);
  assert.ok(onWater < 0.15 * onLand, `${onWater.toFixed(1)} s on the water, ${onLand.toFixed(1)} s on land`);
});

test('nobody lies down on water, on ice that sleeps, on metal, or when the ground is far below', () => {
  const never = {
    'open water': [{ deep: 60, floor: () => -40 }],
    'a world that sleeps': [{ wake: 0 }],
    metal: [{ stuff: 'metal' }],
    'far below': [{}, { height: 400 }],
  };
  for (const [what, [ground, more]] of Object.entries(never)) {
    let most = 0;
    live('humpback', ground, 60, { ...more, each: ({ rubs }) => (most = Math.max(most, rubs)) });
    assert.equal(most, 0, what);
  }
});
