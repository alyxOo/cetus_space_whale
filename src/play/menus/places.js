// Where things are, in words: 'ahead and to the left, further up'.
import { atan2, hypot, PI, round } from '../../core/math.js';
import { SPECIES } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { here, roundFar } from '../page/voyage.js';
import { logbook, state } from '../state.js';

const SECTORS = ['ahead', 'aheadRight', 'right', 'behindRight', 'behind', 'behindLeft', 'left', 'aheadLeft'];

/** direction and distance of a place from where you are, or null on the title. Up is up, however you roll */
function bearing(position) {
  const { position: from, forward } = here;
  if (!from || !position) return null;
  const [x, up, z] = [position.x - from.x, position.y - from.y, position.z - from.z];
  const flat = hypot(forward.x, forward.z) || 1;
  const ahead = (x * forward.x + z * forward.z) / flat;
  const right = (z * forward.x - x * forward.z) / flat;
  const { compass } = texts;
  const level = hypot(ahead, right);
  const height = atan2(up, level);
  const far = hypot(level, up);
  if (height > 1) return { where: compass.above, far };
  if (height < -1) return { where: compass.below, far };
  const where = compass[SECTORS[(round(atan2(right, ahead) / (PI / 4)) + 8) % 8]];
  return { where: where + (height > 0.35 ? compass.andAbove : height < -0.35 ? compass.andBelow : ''), far };
}
/** where to look for something that is not found yet */
export function lookFor(position) {
  const found = bearing(position);
  return found ? texts.logbook.look(found.where, roundFar(found.far)) : texts.logbook.lookLater;
}
export function whereItLives(species) {
  const { home: lives } = texts.species[species];
  if (typeof lives === 'string') return lives; // a nomad
  const home = here.voyage?.homes?.[species];
  const place = here.voyage?.bodies.find((b) => b.id === home) ?? here.phenomena.find((p) => p.id === home);
  const roams = SPECIES[species].voice === 'none' ? texts.logbook.roamsSilent : texts.logbook.roams;
  if (!place) return roams;
  const { id } = place;
  if (id in logbook.worlds || id in logbook.phenomena || state.awake.has(id) || state.visited.has(id)) return lives(place.name);
  const found = bearing(place.position);
  return found ? texts.logbook.livesUnknown(found.where) : roams;
}
