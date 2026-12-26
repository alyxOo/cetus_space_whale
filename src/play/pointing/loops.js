// Pointing at a loop of fire on the star that you are close to: which of them can be meant, and the way through.

/** a loop is meant from so many of its own sizes away. Whoever is closer looks through it at what lies behind, and beyond the second it is too small */
const MEANT = { least: 1.3, most: 14 };

/** eye: where the camera is */
export function createLoopAims({ flight, ways, eye }) {
  const isWhole = (loop) => !!flight.near?.loops?.list.includes(loop) && flight.near.loops.isWhole(loop);
  return {
    /** all that a finger or a click can mean right now */
    get list() {
      return (flight.near?.loops?.list ?? []).filter((loop) => {
        const far = loop.place.distanceTo(eye) / loop.radius;
        return far > MEANT.least && far < MEANT.most && isWhole(loop);
      });
    },
    /** the stick that leads through it. Null as soon as it has snapped @param {import('../pointing.js').Goal} goal */
    goThrough: ({ thing }) => (isWhole(thing) ? ways.through(thing) : null),
  };
}
