// What happens when a world wakes up: light and sound all around it, the news, and the animals that come to live there.
import { later } from '../../core/clock.js';
import { damp, v3 } from '../../core/math.js';
import { chance } from '../../core/random.js';
import { texts } from '../../data/texts.js';
import { shared } from '../../render/stage.js';
import { noteWorld, saveVoyage, state } from '../state.js';
import { CYAN, PINK, SUN } from './colours.js';
import { pluralOf } from './names.js';

const SPARKS = 150;
const RINGS = 3;
const FINALE = 9; // seconds until the finale if it was the last one
const TELLS = { comers: 5, open: 11 }; // and until the news who comes to live there and what you can do there now

/** onWake(world) is called after everybody has heard of it */
export function createWaking({ world, flight, effects, audio, life, hud, view, constellation, progress, onWake }) {
  const { news } = texts;
  const toYou = v3();
  const up = v3(0, 1, 0);

  /** atOnce: it woke up long ago, so its light in the figure of the whale does not have to spread first */
  function setAwake(body, atOnce) {
    body.wake = 1;
    body.awake = true;
    state.awake.add(body.id);
    state.half.delete(body.id);
    constellation?.wake(body.id, atOnce);
  }
  function shine({ position, radius, air }) {
    toYou.subVectors(flight.animal.position, position).normalize();
    for (let i = 0; i < RINGS; i++)
      effects.ring(position, i ? toYou : up, radius * (1 + i * 0.1), radius * (3.2 + i), 2.8 + i * 0.6, air, {
        width: 0.022,
        speed: 0,
        power: 1.4,
      });
    effects.sparks(SPARKS, () => {
      const out = chance.ball().normalize();
      return [
        position.clone().addScaledVector(out, radius * 1.01),
        out.clone().multiplyScalar(radius * chance.span(0.12, 0.45)),
        chance.span(2, 5),
        chance.pick([CYAN, PINK, SUN]),
        radius * chance.span(0.004, 0.012),
      ];
    });
  }
  /** who comes here now: those who live here, or else nomads who stop on their way */
  function tellWhoComes({ id, name }) {
    const comers = Object.entries(world.voyage.homes).filter(([, home]) => [home].flat().includes(id));
    const [species, home] = comers.find(([, only]) => only === id) ?? comers[0] ?? [];
    const tell = Array.isArray(home) ? news.stop : news.settle;
    if (species) later(TELLS.comers, () => hud.say(tell(pluralOf(species), name)));
  }

  /** what you can do there now */
  function tellWhatIsOpen({ deep, ice, stuff }) {
    if (deep) later(TELLS.open, () => hud.say(news.thawed[ice ? 'ice' : stuff === 'gas' ? 'gas' : 'sea'], 5));
  }

  return {
    wakeUp(body) {
      setAwake(body, false);
      noteWorld(body, state.voyage);
      state.visited.add(body.id);
      audio.awake(world.bodies.indexOf(body));
      audio.layers(progress.count(), true);
      shine(body);
      view.shake(0.8);
      hud.flash('wake');
      hud.arrive(body.name, news.awake(body.name));
      tellWhoComes(body);
      tellWhatIsOpen(body);
      life.homecoming(body);
      world.vents?.celebrate(body, body.wakeFrom);
      onWake(body);
      saveVoyage();
      progress.check(FINALE);
    },
    /** worlds that were awake when you left, or had heard a part of a song */
    restore() {
      for (const body of world.bodies) {
        if (state.awake.has(body.id)) setAwake(body, true);
        else if (body.sleeps && !body.awake) body.wake = state.half.get(body.id) ?? 0;
      }
      shared.uLife.value = progress.share(); // also when nothing is awake: the voyage before may have left a bright sky behind
      if (state.finished) constellation?.finale(Infinity);
      audio.layers(progress.count(), true);
    },
    /** the sky gets lighter with every world of the story */
    step(dt) {
      shared.uLife.value = damp(shared.uLife.value, progress.share(), 0.6, dt);
    },
  };
}
