// Wild sharks and rays near you have their company of small fish too. Only the closest one, for the small ones are hard to see.
import { camera } from '../../render/stage.js';

const EVERY = 1.5; // seconds between two looks around
const NEAR = 160; // units, and four lengths of its own more
const STAYS = 60; // units that another one has to be closer, or the small fish would jump from one to the next before your eyes

/** Returns update(dt), which gives the closest wild host its company and takes it from the last one */
export function createHosts({ scene, groups, escorts }) {
  let host = null;
  let lookIn = 0;
  function findHost() {
    let best = null;
    let least = NEAR;
    for (const g of groups) {
      if (!g.dressed || !g.social.escorts.length) continue;
      for (const { body } of g.members) {
        const d = body.position.distanceTo(camera.position) - body.length * 4 - (body === host ? STAYS : 0);
        if (d < least) [best, least] = [body, d];
      }
    }
    return best;
  }
  return function update(dt) {
    if ((lookIn -= dt) >= 0) return;
    lookIn = EVERY;
    const best = findHost();
    if (best === host) return;
    if (host && host !== scene.player) escorts.release(host);
    host = best;
    if (best) escorts.attach(best, best.species === 'whaleshark' ? 1 : 0.6);
  };
}
