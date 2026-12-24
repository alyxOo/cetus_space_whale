// The large animals closest to the camera: small fish, jellyfish and the sparks in the wake make room for them. Everybody else is too far away to matter.
import { camera } from '../../render/stage.js';

const MOST = 8;

/** Returns { list, clear(), consider(body, reach) }. In every frame clear it first, then let everybody be considered. list: the closest first */
export function createClosest() {
  const list = [];
  const ranks = []; // of the same animals: large ones count from farther away
  return {
    list,
    clear() {
      list.length = ranks.length = 0;
    },
    consider(body, reach) {
      const d = body.position.distanceToSquared(camera.position);
      if (d > reach * reach) return;
      const rank = d / body.length;
      let i = list.length;
      while (i > 0 && ranks[i - 1] > rank) i--;
      if (i >= MOST) return;
      // the others move on by one, and the last of a full list is forgotten
      if (list.length < MOST) list.push(body);
      for (let k = list.length - 1; k > i; k--) {
        list[k] = list[k - 1];
        ranks[k] = ranks[k - 1];
      }
      list[i] = body;
      ranks[i] = rank;
    },
  };
}
