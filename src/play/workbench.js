// The handle by which tests and plays hold the game. The game that is played does not have it.

/** live: what changes while the game runs, each with a function that says what it is now. fixed: everything else */
export function openWorkbench(live, fixed) {
  const game = { ...fixed };
  for (const [name, get] of Object.entries(live)) Object.defineProperty(game, name, { get, enumerable: true });
  Object.assign(globalThis, { game });
}
