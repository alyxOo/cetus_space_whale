// How the autopilot plays with a star, step by step and with the stick: it sings to it until all of it rings, and swims through a loop of fire.

const LISTENS = 4; // seconds that it swims on quietly while the star rings
const HOOP = { sings: 3.2, calls: 4 }; // from so many times the size of a loop it sings to it, for so many seconds

/** Each of them gives the stick of this moment, or null when the game is over, as those in moves.js */
export function createStarMoves({ flight, ways }) {
  return {
    /** along over the star with a song, and on without one while it rings @param {import('./moves.js').Game} game */
    ring(game) {
      if (game.phase === 'sing' && game.since > game.stays) Object.assign(game, { phase: 'listen', since: 0 });
      if (game.phase === 'listen' && game.since > LISTENS) return null;
      return { ...ways.along(flight.near, game.height), sing: game.phase === 'sing' };
    },
    /**
     * To a loop of fire, which rises when it hears a song, and through its middle. As soon as it is thrown out the game is over, see ../../autopilot.js
     * @param {import('./moves.js').Game} game
     */
    hoop(game) {
      const { loop, body } = game;
      if (!body.loops.isWhole(loop)) return null;
      const sings = game.sung < HOOP.calls && loop.place.distanceTo(flight.animal.position) < loop.radius * HOOP.sings;
      if (sings) game.sung += game.dt;
      return { ...ways.through(loop), sing: sings };
    },
  };
}
