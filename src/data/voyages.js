// Where you can travel: the constellation of the whale, our own solar system, and endless invented skies. Each of the three has a file in voyages/.
// Here stands what can be said about a voyage and about a world. A new world is one more entry in the table of its voyage.
import { CETUS } from './voyages/cetus.js';
import { createSolar } from './voyages/solar.js';

export { createEndless } from './voyages/endless.js';
export const VOYAGES = { cetus: CETUS, solar: createSolar(new Date()) };

/** @typedef {import('three').Vector3} Vector3 */

/**
 * Only `id`, `name`, `at`, `radius` and `ink` are needed, and a `surface` for everything but stars. Places and sizes are those of the map, map.js makes them large.
 *
 * @typedef {object} World
 * @property {string} id
 * @property {string} name
 * @property {Vector3} at its middle
 * @property {number} radius
 * @property {'planet' | 'giant' | 'moon' | 'star'} [kind] a planet, if nothing else is said
 * @property {string} [line] one playful sentence. If a world is invented, it says so with a wink
 * @property {string[]} [facts] real astronomy, and nothing else, so an invented moon has none
 * @property {boolean} [main] it belongs to the story of its voyage
 * @property {boolean} [sleeps] false: it is awake from the beginning and nobody has to sing to it
 * @property {number} [seed] another number makes another world from the same recipe
 * @property {string[]} ink its six colours. What each of them is for stands in the recipe, those that are left out are black.
 *   A star has four: dark, middle, bright, white hot
 * @property {number} [tilt] degrees by which its axis leans forward, 14 if nothing else is said
 * @property {number} [lean] and to the side, 8 if nothing else is said
 * @property {Vector3} [axis] the direction of its north pole, if that is known. Then it needs neither tilt nor lean
 * @property {boolean} [isBackwards] seen from above that pole it turns clockwise
 * @property {number} [turnsIn] so many of our days it takes to turn once, if that is known. The others turn the slower the larger they are
 *
 * what it is made of
 * @property {string} [surface] a recipe from world/surfaces.js
 * @property {number[]} [mix] the four knobs of that recipe, else they stand as the recipe says
 * @property {string} [stuff] what one touches on it, see world/surfaces.js. As the next two, else it is what the recipe says
 * @property {number} [deep] how deep its sea or its clouds are, as a share of the radius
 * @property {boolean} [shell] a sea lies under its ice
 * @property {{ colour: string, height?: number, thick?: number } | null} [air] height: as a share of the radius. thick: through 1 you still see the stars.
 *   A world without this has no air
 * @property {{ colour?: string, cover?: number, kind?: number, height?: number } | null} [clouds] cover: 0 to 1. kind: 0 storms, 1 streaks, 2 small fleecy
 *   ones, 3 a few great cyclones. null: none at all. If nothing is said it has those that belong to its surface
 * @property {{ profile: 'own' | 'saturn' | 'uranus', seed: number, inner: number, outer: number, ink: string[] }} [ring] inner, outer: in radii
 * @property {number[]} [light] red, green and blue of the sunlight on its ground, else a paler one than in space
 *
 * a real one that wears photographs
 * @property {string} [map] its photograph in maps/. With it go extraMap for heights and clouds, and nightMap for the lights of its cities
 * @property {string} [extraMap]
 * @property {string} [nightMap]
 * @property {number[]} [photo] contrast and strength of the colours
 * @property {number[]} [blank] the colour of the places that no probe has photographed
 * @property {number[][]} [known] mountains and basins, up to 16: latitude, longitude and width in degrees, height as a share of the radius
 * @property {number[]} [show] latitude and longitude of a place that lies in the sun at the beginning
 * @property {{ surface: string, ink: string[], mix?: number[] }} [fallback] what it is made of when the photograph cannot be loaded
 *
 * a star
 * @property {string} [glow] the colour in which it glimmers while it sleeps
 * @property {number} [grain] size of the cells on it
 * @property {number} [calm] 0: a churning giant, 1: as our Sun
 * @property {number} [pulse] seconds of one breath
 * @property {number} [flares] seconds between two flares
 * @property {{ count: number, high: [number, number], wide: [number, number], ink: string[] }} [loops] the loops of fire that stand on it, six at most. high: their
 *   top above the ground, wide: half of the way between their feet, both in radii. ink: of the gas at the foot, on its way up and at the top
 */

/**
 * @typedef {object} Voyage
 * @property {string} id
 * @property {string} name
 * @property {number} [seed] the number of an endless sky
 * @property {{ cool?: string[], warm?: string[], natural: number, stars: number, seed: number, tint: number[], haze: number }} sky
 *   cool, warm: two colours each for the gas. natural: 0 for coloured gas, 1 for the Milky Way as we see it. tint: the colour of the empty sky.
 *   haze: how fast far things sink into it
 * @property {{ style: 'sliced' | 'body', position: Vector3, radius: number, light: Vector3, ink?: string[] }} sun
 *   sliced: the great one behind the sky, with three colours. body: it is one of the worlds
 * @property {{ position: Vector3, lookAt: Vector3 }} start
 * @property {number} [edge] so far from the middle a current turns you round, EDGE in config.js if nothing else is said
 * @property {Vector3[][]} [ways] the orbits of the planets, for the chart
 * @property {World[]} bodies
 * @property {import('./nebulae.js').Nebula[]} clouds its nebulae, at most eight. They are landmarks as well
 * @property {Object<string, string | string[]>} homes where a species lives: the id of a world or of a landmark, for a nomad the worlds on its way.
 *   Whoever is missing finds a home in life/homes.js
 * @property {string[]} main ids of the worlds that tell the story, in the order of the journey
 */
