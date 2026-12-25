// Wild animals that rub on the ground now and then, as they do in the sea: who does it and where, that they really get down and up again, and not into the ground.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, planet, stage, world } from './sea.mjs';
import { begin, updateGroup } from '../src/life/groups.js';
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
