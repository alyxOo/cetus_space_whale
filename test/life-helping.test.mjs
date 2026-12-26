// Those who have left your side to do something for you come back without touching you, however you swim meanwhile. No picture and no rest of the game is needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SPECIES } from '../src/data/species.js';
import { begin, comeBack, sendOut } from '../src/life/groups.js';
import { SOCIAL } from '../src/life/social.js';
import { closeness } from '../src/life/steering.js';
import { stage, swim } from './sea.mjs';

const WORK = { dolphin: 'roundup', orca: 'strike', manta: 'vortex', narwhal: 'watch', whaleshark: 'gather' };
/** how you swim while they come back: from one side to the other, or down and then the ground bends your nose up within a moment. Radians a second, left and up */
const WAYS = {
  turning: (t) => [Math.sin(t * 0.9) > 0 ? 1 : -1, 0.2 * Math.sin(t * 2.1)],
  stopped: (t) => (t % 4 < 2 ? [0, -0.6] : t % 4 < 2.2 ? [0, 6] : [0, 0]),
};

/** they work for you, you call them back after some seconds, and how close they come to your skin until they are at your side again */
function comeBackTo(you, species, { steer, works, seed }) {
  const s = stage(species, you, { count: SOCIAL[species].cast[1], seed });
  const { scene, player, group } = s;
  const speed = 60 * SPECIES[you].view ** 0.7;
  begin(group, 'follow', Infinity);
  Object.assign(group, { until: Infinity, carried: 1 });
  swim(s, 7, { speed, steer: () => [0, 0] });
  const place = player.position.clone().addScaledVector(player.forward, speed * 5);
  sendOut(group, { shape: WORK[species], place, wide: 15 }, scene);
  swim(s, works, { speed, steer: () => [0, 0] });
  assert.ok(group.task, `${species} at work`);
  comeBack(group);
  let least = Infinity;
  const began = scene.time;
  const each = () => {
    for (const member of group.members) if (group.contact?.b !== member) least = Math.min(least, closeness(player, member.body).gap); // two that touch on purpose may do so
  };
  swim(s, 10, { speed, steer: () => steer(scene.time - began), each });
  assert.equal(group.task, null, `${species} are still at it`);
  return least;
}
for (const [name, steer] of Object.entries(WAYS))
  test(`whoever has helped you comes alongside without touching you, also when you are ${name}`, () => {
    for (const [species, yous] of Object.entries({
      dolphin: ['humpback', 'bluewhale', 'spermwhale'],
      manta: ['dolphin', 'bluewhale'],
      whaleshark: ['dolphin', 'humpback'],
      narwhal: ['humpback'],
      orca: ['orca'],
    }))
      for (const you of yous)
        for (let i = 0; i < (species === 'dolphin' ? 8 : 3); i++) {
          const least = comeBackTo(you, species, { steer, works: 3 + (i % 4) * 1.3, seed: 3 + i * 7 });
          assert.ok(least > 0, `${species} and ${you}: ${(-least).toFixed(2)} units deep, the ${i + 1}th time`);
        }
  });
