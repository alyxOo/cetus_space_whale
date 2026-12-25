// What your animal and its calf look at: whoever has just sounded, each other, or the closest stranger.

const GLANCE = [1.4, 4]; // seconds that they look at one thing

/** The closest wild animal that is drawn, or null. range: in units. counts(species): is it one of those that are meant? Without it everybody is */
export function closestStranger(groups, position, range, counts = (species) => true) {
  let best = null;
  for (const g of groups) {
    if (!g.near || !counts(g.species)) continue;
    for (const { body } of g.members) {
      if (body.ghost) continue;
      const d = body.position.distanceTo(position);
      if (d < range) [best, range] = [body, d];
    }
  }
  return best;
}

/** Returns lookFor(body, calf, dt): the place in the world that your animal or your calf looks at, or null */
export function createEyes({ scene, groups, chance }) {
  const states = { adult: { left: 0, at: null }, calf: { left: 0, at: null } };
  function choose(body, calf) {
    const { player, loud } = scene;
    if (loud.until > scene.time && loud.animal && loud.animal !== body) return loud.animal.position;
    const stranger = closestStranger(groups, body.position, 14 * body.length + 40);
    const k = chance();
    if (stranger && k < 0.55) return stranger.position;
    const other = body === player ? calf?.animal : player;
    return other && k < 0.85 && calf?.mode !== 'drink' ? other.position : null;
  }
  return function lookFor(body, calf, dt) {
    const state = states[body.age];
    if ((state.left -= dt) > 0) return state.at;
    state.left = chance.span(...GLANCE);
    state.at = choose(body, calf);
    return state.at;
  };
}
