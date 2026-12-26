// Builds everything that belongs to one voyage, in the order in which the parts need each other, and takes it away again.
import { forgetPlans, now } from '../core/clock.js';
import { createEndless, VOYAGES } from '../data/voyages.js';
import { createLife } from '../life/life.js';
import { prepareSkins } from '../life/skins.js';
import { appear, hideAway } from '../render/appear.js';
import { compilePasses } from '../render/bake.js';
import { pictureMaterials } from '../render/post.js';
import { view as screen } from '../render/quality.js';
import { camera, scene } from '../render/stage.js';
import { createConstellation } from '../world/constellation.js';
import { createGates } from '../world/gates.js';
import { createSwarms } from '../world/swarms.js';
import { createPhenomena } from '../world/phenomena.js';
import { createRocks } from '../world/rocks.js';
import { createWorld } from '../world/world.js';
import { createPilot } from './autopilot.js';
import { createCamera } from './camera.js';
import { createCompany } from './company.js';
import { createFeeding } from './feeding.js';
import { createFlight } from './flight.js';
import { createPointing } from './pointing.js';
import { state } from './state.js';
import { createWays } from './ways.js';

/** lets the page breathe between two pieces of work */
export const breathe = () => new Promise((go) => setTimeout(go, 0));

/**
 * What there is before anybody swims. tell(0..1) hears how far it is, on hears what happens to the swimmer (see play/happenings.js),
 * onFill(percent) of every bite. wakes: ribbons of light for those who help you, and count: how many
 */
export async function buildVoyage(id, seed, { effects, audio, wakes, count, on, onFill, tell }) {
  const voyage = id === 'endless' ? createEndless(seed) : VOYAGES[id];
  const passes = compilePasses(pictureMaterials);
  const skins = prepareSkins(state.species);
  const world = await createWorld(voyage, { awake: [...state.awake], onProgress: (share) => tell(0.04 + share * 0.6) });
  const phenomena = createPhenomena(voyage, world);
  const gates = createGates(world, world.group);
  const rocks = createRocks(world, world.group);
  const swarms = createSwarms(world, world.group);
  tell(0.7);
  await breathe();
  const life = createLife(world, effects, audio, { phenomena: phenomena.list });
  const constellation = id === 'cetus' ? createConstellation(world) : null;
  await skins;
  tell(0.8);

  const flight = createFlight({ world, phenomena, gates, rocks, swarms, on });
  const view = createCamera({ world, flight, camera, screen });
  const feeding = createFeeding({ swarms, effects, audio, onFill });
  const ways = createWays({ world, flight, rocks, swarms });
  const company = createCompany({ world, phenomena, flight, swarms, feeding, life, effects, audio, wakes, count });
  const pilot = createPilot({ world, swarms, gates, phenomena, life, flight, ways, company });
  const pointing = createPointing({ world, swarms, gates, phenomena, life, flight, ways, view });
  return {
    voyage,
    world,
    phenomena,
    gates,
    rocks,
    swarms,
    life,
    constellation,
    flight,
    view,
    feeding,
    ways,
    company,
    pilot,
    pointing,
    passes, // resolves when the shaders of the picture are ready
    round: state.again, // it may be begun anew on another device meanwhile
    since: now(), // from here on its worlds turn
    dispose() {
      company.forget(); // the ribbons of light behind them are needed again
      forgetPlans();
      audio.inCloud(false); // perhaps you leave from inside a cloud or a sea, and the next voyage begins in the open
      audio.inSea(false);
      for (const part of [life, constellation, phenomena, swarms, gates, rocks, world]) part?.dispose?.();
    },
  };
}

/** Shows what the first picture needs and hides everything else, which it returns: first what the story begins with. first: the things that must be there */
export async function raiseCurtain({ passes, constellation }, first) {
  const rest = [];
  scene.traverse((/** @type {any} */ o) => o.material && o.layers.isEnabled(0) && !first.has(o) && rest.push(o));
  rest.forEach(hideAway);
  await Promise.all([passes, ...[...first].filter(Boolean).map(appear)]);
  const next = new Set(constellation?.meshes);
  return [...rest.filter((o) => next.has(o)), ...rest.filter((o) => !next.has(o))];
}
/**
 * The rest gets ready in small steps, while the title is on the screen or you swim off already. isOver(): nobody needs it any more. onStep(): something more can
 * be seen
 */
export async function finishLoading({ world, life }, rest, { isOver, onStep }) {
  const steps = async function* () {
    for (const thing of rest) yield await appear(thing);
    yield await world.prepare();
    while (await world.openNext()) yield;
    yield* life.prepare();
  };
  for await (const step of steps()) {
    if (isOver()) return step;
    onStep();
    await breathe();
  }
  if (__TEST__) console.log('everything is ready');
}
