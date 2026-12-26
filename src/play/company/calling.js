// A blue whale calls, and its voice goes out farther than any other. Somewhere a world or a landmark that you have not found yet answers: it shines, you hear it, and
// the display, the logbook and the chart know from now on where it is.
import { max, min, v3 } from '../../core/math.js';
import { logbook, state } from '../state.js';
import { isWorld } from '../story.js';

const CALL = { rings: 4, every: 0.7, grows: 420, seconds: 4.5, speed: 160 }; // units for a blue whale, and units a second
const ANSWERS = [3.4, 6]; // seconds until it comes back, however far away it is
const FARTHEST = 400000; // units. From there it takes the longest
const SHOWS = 13; // seconds for which the display points there
const FLASHES = 3;

/** @param {import('./tools.js').Tools} tools @param {(event: string, detail: any) => void} tell */
export function createCalling({ world, phenomena, flight, life, effects, audio, show, flash, hearing, soon, tints }, tell) {
  const way = v3();
  const isFound = (place) =>
    state.heard.has(place.id) ||
    (isWorld(place) ? state.visited.has(place.id) || (place.sleeps && place.awake) : place.id in logbook.phenomena);
  /** the places that nobody has shown you yet. Shooting stars come to you by themselves */
  const hidden = () => [...world.bodies, ...phenomena.list].filter((place) => place.id && place.kind !== 'meteors' && !isFound(place));
  /** the closest one of them, or null. Where you are nobody has to look for */
  function use() {
    const { position } = flight.animal;
    let best = null;
    let least = Infinity;
    for (const place of hidden()) {
      const far = place.position.distanceTo(position) - place.radius;
      if (far > place.radius && far < least) [best, least] = [place, far];
    }
    return best;
  }
  function answer(place) {
    const { name, position, radius } = place;
    state.heard.add(place.id);
    for (let i = 0; i < FLASHES; i++)
      soon(i * 0.8, () => flash(position, radius * 1.5, tints.bluewhale, { power: 2.2, seconds: 3.2, width: 0.03 }));
    audio.farAnswer(hearing(position).pan);
    show(() => name, position, radius, SHOWS);
    tell('answer', place);
  }
  return {
    isPossible: () => hidden().length > 0,
    use,
    begin(helper, place) {
      const { group } = helper;
      const { body } = life.say(group, 'call', { power: 1, strength: 1, member: group.members[0] });
      Object.assign(helper, {
        place,
        answersIn: ANSWERS[0] + (ANSWERS[1] - ANSWERS[0]) * min(1, body.position.distanceTo(place.position) / FARTHEST),
      });
      const s = max(body.length / 22.5, 0.6);
      for (let i = 0; i < CALL.rings; i++)
        soon(i * CALL.every, () => {
          way.subVectors(place.position, body.mouth).normalize();
          const more = { width: 0.018, speed: flight.speed + CALL.speed, power: 1.5 - 0.25 * i };
          effects.ring(body.mouth, way, 2 * s, CALL.grows * s, CALL.seconds, tints.bluewhale, more);
        });
    },
    step(dt, helper) {
      if (!helper.place || (helper.answersIn -= dt) > 0) return true;
      const place = isFound(helper.place) ? use() : helper.place; // you may have found it yourself meanwhile
      helper.place = null;
      if (!place) return false;
      answer(place);
      helper.isUsed = true;
      return true;
    },
    end(helper) {
      helper.place = null;
    },
  };
}
