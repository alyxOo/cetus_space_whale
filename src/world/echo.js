// Whoever sings low over a world lights it up: a ring of light runs over the ground from the place below, and what grows there answers, for the eyes and the ears.
import { clamp, max, min, v3 } from '../core/math.js';
import { camera } from '../render/stage.js';

const LOW = 0.6; // radii above the ground. Higher up nobody down there hears a song
const STAR = 1; // the same over a star, which hears whoever sings to it from as far away as a world that sleeps
const RING = { reach: 640, speed: 190, wide: 26 }; // units, units a second and units, for whoever sings right over the ground
const HIGHER = { reach: 2.4, speed: 0.75, wide: 0.07 }; // times the height above it. From high up the ring has to be larger, or nobody would see it
const LOST = 0.55; // so much weaker is a song that comes from as high up as it can

/**
 * @param {{ survey: ReturnType<typeof import('./survey.js').createSurvey>, waves: ReturnType<typeof import('./bodies/waves.js').createWaves>,
 *   growth: ReturnType<typeof import('./growth.js').createGrowth> }} world
 */
export function createEcho({ survey, waves, growth }) {
  const from = v3();
  const [side, above, back] = [v3(), v3(), v3()];
  /** the ring runs over the ground of a body from the place below, and this is who answers it: the star itself, or what grows there */
  function answersOf(body, { p, height, strength, count }) {
    if (body.answer) return body.answer(from, p, { height, strength, count });
    const [reach, speed, wide] = ['reach', 'speed', 'wide'].map((name) => max(RING[name], height * HIGHER[name]));
    waves.send(from, { strength, reach: min(reach, body.radius * 1.4), speed, wide });
    return growth.answers(from, { speed, reach, strength, count });
  }
  /**
   * somebody sings or calls at p. strength: 1 for your own voice, less for others. count: how many plants are heard at most. ear: where you are, if it is not
   * you who sings
   * @param {import('three').Vector3} p
   * @param {{ strength?: number, count?: number, ear?: import('three').Vector3 }} [voice]
   * @returns {{ rings: string, wait: number, size: number, distance: number, pan: number, strength: number }[]} who answers, for audio.chimes()
   */
  return (p, { strength = 1, count = 14, ear = p } = {}) => {
    const body = survey.nearest(p);
    if (!body) return [];
    const height = survey.exactAltitude(p, body);
    const low = body.radius * (body.kind === 'star' ? STAR : LOW);
    if (height > low) return [];
    // from the place below, or from right where the singer is if that is in a sea
    from.subVectors(p, body.position);
    from.multiplyScalar(1 - max(0, height) / from.length()).add(body.position);
    const left = strength * (1 - LOST * max(0, height / low));
    camera.matrixWorld.extractBasis(side, above, back);
    return answersOf(body, { p, height, strength: left, count }).map(({ place, ...answer }) => {
      const distance = place.distanceTo(ear);
      return { ...answer, distance, pan: clamp(place.sub(camera.position).normalize().dot(side), -1, 1) };
    });
  };
}
