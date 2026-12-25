// While the panel of a menu covers a part of the screen, the picture moves aside, so that the animal swims in the middle of what is free.
import { abs, clamp, damp, v3 } from '../../core/math.js';
import { prefs } from '../../core/store.js';

const RATE = 6; // how quickly it glides there
const CLOSE = 0.0005; // of half the screen. Nobody can see less

/** camera: the one of three.js. animal(): where the animal is in space */
export function createRoom(camera, animal) {
  const goal = { x: 0, y: 0 }; // how far the picture is moved to the right and up. 1 is half the screen
  const now = { x: 0, y: 0 };
  const seen = v3();
  let wanted = null; // the place that the panel has asked for
  let aspect = 0; // of the picture at that time
  const isThere = () => abs(goal.x - now.x) < CLOSE && abs(goal.y - now.y) < CLOSE;
  /** the lens keeps its place and its direction, only another part of what it could see becomes the picture */
  function apply() {
    const isMoved = !!(now.x || now.y);
    camera.view = { enabled: isMoved, fullWidth: 1, fullHeight: 1, offsetX: -now.x / 2, offsetY: now.y / 2, width: 1, height: 1 };
    camera.updateProjectionMatrix();
  }
  /**
   * Where in the picture the animal should be, from -1 at the left and at the bottom to 1. Without a place the picture is as it always was
   * @param {{ x?: number, y?: number } | null} place
   */
  function make(place) {
    wanted = place;
    aspect = camera.aspect;
    Object.assign(goal, { x: 0, y: 0 });
    if (!place) return;
    seen.copy(animal()).project(camera);
    if (place.x !== undefined) goal.x = clamp(place.x - (seen.x - now.x));
    if (place.y !== undefined) goal.y = clamp(place.y - (seen.y - now.y));
  }
  return {
    make,
    /** one step on the way, dt in seconds. Tells whether the picture looks different now */
    step(dt) {
      if (camera.aspect !== aspect) make(wanted); // the window has another shape, and with it the animal stands somewhere else in the picture
      if (now.x === goal.x && now.y === goal.y) return false;
      now.x = damp(now.x, goal.x, RATE, dt);
      now.y = damp(now.y, goal.y, RATE, dt);
      if (prefs.calm || isThere()) Object.assign(now, goal);
      apply();
      return true;
    },
  };
}
