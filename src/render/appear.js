// Shaders take a while to build. Whatever still waits for its own stands on a layer that the camera does not look at, so that the rest of the picture goes on.
import { compile } from './bake.js';
import { rehearse } from './post.js';
import { camera } from './stage.js';

const WAITING = 31;
const put = (object, layer) => object.traverse((o) => o.layers.set(layer));

/** nobody sees this and everything in it until appear() is through */
export const hideAway = (object) => put(object, WAITING);
/** builds the shaders side by side, draws everything once out of sight, and shows it */
export async function appear(object) {
  await compile(object, camera);
  put(object, 0);
  rehearse(object);
}
