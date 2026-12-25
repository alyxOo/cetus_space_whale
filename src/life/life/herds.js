// Wild groups of one kind that meet swim on as one, and part again after a while or when there are too many of them. What other kinds do when they meet
// stands in life/groups.js.
import { isBound, meet, merge, split } from '../groups.js';

const EARSHOT = 3000; // units: farther away from you than this nobody needs to know whether they meet
const TOGETHER = 100; // seconds until two groups part again

/** where a group belongs: its home, or its way from world to world */
export const waysOf = ({ own, home, route, leg, way, stay, underway }) => ({ own, home, route, leg, way, stay, underway });

/** Call it about once a second. groups: those that become one leave this list, those that part join it */
export function mingle(groups, scene) {
  for (let i = 0; i < groups.length; i++) {
    const a = groups[i];
    for (let j = i + 1; j < groups.length; j++) {
      const b = groups[j];
      if (a.far > EARSHOT && b.far > EARSHOT) continue;
      if (meet(a, b, scene) !== 'merge' || !a.dressed || !b.dressed) continue;
      if (a.guests || b.guests) continue; // one after the other, or nobody would know any more who came with whom
      a.guests = { count: b.members.length, ways: waysOf(b) };
      merge(a, b);
      groups.splice(j--, 1);
      a.together = scene.time;
    }
    const other = part(a, scene);
    if (other) groups.push(other);
  }
}
/** The guests of a group leave it again, all of them and nobody else: a male that travels alone goes on alone. Returns them, or null */
function part(group, scene) {
  const { guests } = group;
  const isLarge = group.members.length > group.social.largest;
  const isOver = scene.time - group.together > TOGETHER;
  if (!guests || !(isLarge || isOver) || isBound(group)) return null;
  group.guests = null;
  return Object.assign(split(group, guests.count), guests.ways, { dressed: group.dressed });
}
