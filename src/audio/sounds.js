// Everything that is neither music nor voice, one file in sounds/ for each topic.
import { createBreathing } from './sounds/breathing.js';
import { createChimes } from './sounds/chimes.js';
import { createEating } from './sounds/eating.js';
import { createFanfares } from './sounds/fanfares.js';
import { createGround } from './sounds/ground.js';
import { createPlaces } from './sounds/places.js';
import { createShelf } from './sounds/shelf.js';
import { createStarSounds } from './sounds/stars.js';
import { createSwimming } from './sounds/swimming.js';
import { createTones } from './sounds/tones.js';
import { createVentSounds } from './sounds/vents.js';
import { createWater } from './sounds/water.js';

/**
 * @param {import('./engine.js').Engine} engine
 * @param {() => import('./music.js').Music} currentMusic what is playing right now, so that the sounds can fit
 */
export function createSounds(engine, currentMusic) {
  const tones = createTones(engine);
  const shelf = createShelf(engine);
  // what is painted for the first ones is ready first
  const [eating, ground, places] = [
    createEating(engine, tones, shelf),
    createGround(engine, tones, shelf, currentMusic),
    createPlaces(engine, tones, shelf, currentMusic),
  ];
  return {
    ...createSwimming(engine, tones),
    ...eating,
    ...createBreathing(engine),
    ...createFanfares(engine, tones, currentMusic),
    ...places,
    ...ground,
    ...createChimes(engine, shelf, currentMusic),
    ...createVentSounds(engine, tones, currentMusic),
    ...createStarSounds(engine, tones, currentMusic),
    ...createWater(engine, tones, shelf),
    /** every now and then as long as there is sound */
    tick() {
      places.tick();
      shelf.tick();
    },
  };
}
