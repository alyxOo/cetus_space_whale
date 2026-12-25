// What grows on worlds and on the floor of their seas: it bends when somebody swims past, and lights up when a song runs over it.

/**
 * Where the animal is that you are, for whatever bends before it
 * @typedef {{ position: import('three').Vector3, velocity: import('three').Vector3, size: number }} Swimmer size: 1 is a humpback
 */

/**
 * bodies: the worlds, see bodies/record.js. waves: the songs that run over them, see bodies/waves.js. parent: the group of the voyage
 * @param {{ bodies: any[], waves: ReturnType<typeof import('./bodies/waves.js').createWaves>, parent: import('three').Group }} world
 */
export function createGrowth({ bodies, waves, parent }) {
  return {
    /** @param {number} dt @param {import('three').Vector3} eye @param {Swimmer} [swimmer] */
    update(dt, eye, swimmer) {},
    dispose() {},
  };
}
