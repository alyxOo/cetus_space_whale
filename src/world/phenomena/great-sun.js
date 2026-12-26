// The great sun behind it all is hollow, and there is a way in between its slices. It dances to a song, and its light fills one. How it looks stands in ../sun.js.
import { abs, clamp, damp, exp, max, smoothstep, v3 } from '../../core/math.js';
import { sliceAt } from '../sun.js';
import { createGroup, disposeGroup } from './parts/space.js';

const ROLLS = 0.035; // slices a second at which they sink, seen from afar
const STILL = { from: 6000, to: 90000 }; // units from the wall: whoever is closer than the first sees them stand still, or they would rush past
const HEARS = { rise: 2.6, fall: 1.1 }; // how quickly it takes up a song, and forgets it
const RING = 0.22; // of its way a ring of light runs over the sun in a second
const JUMP = 4000; // units in one step. Whoever moves farther was put there, and has not come through a wall
const WARMS = 0.5; // seconds between two helpings of light
const WALL = 420; // units of free space right at the wall, so that nobody crawls through it

/** @param {import('./index.js').Entry} entry */
export function greatSun({ position, radius }, { world }) {
  const group = createGroup(position, 1);
  const { uniforms, face } = world.slicedSun ?? { uniforms: null, face: null }; // the tests have worlds without a picture
  const roll = uniforms?.uRoll ?? { value: 0 };
  const before = v3();
  let isKnown = false; // it was somewhere in the last step
  let warmIn = 0;

  /** it has come through the wall */
  function pass(p, isIn, tell) {
    const { number, isGap } = sliceAt(p.y / radius, roll.value);
    uniforms?.uRing.value.set(p.x, p.y, p.z, 0).divideScalar(p.length() || 1);
    if (uniforms) uniforms.uRing.value.w = 0.001;
    tell('slice', { number, isGap, isIn });
  }
  return {
    group,
    update(dt, eye, player, tell) {
      const off = abs(eye.length() - radius);
      roll.value += dt * ROLLS * max(0.004, smoothstep(STILL.from, STILL.to, off));
      if (uniforms) {
        const { uVoice, uInside, uRing } = uniforms;
        face(eye);
        const isInside = eye.length() < radius;
        const faces = player ? smoothstep(0.35, 0.85, -before.dot(player.forward ?? before) / max(1, before.length())) : 0;
        const heard = player ? player.voice * (isInside ? 1 : faces) : 0;
        uVoice.value = damp(uVoice.value, heard, heard > uVoice.value ? HEARS.rise : HEARS.fall, dt);
        uInside.value = isInside ? 1 : 0;
        if (uRing.value.w > 0) uRing.value.w = uRing.value.w > 0.98 ? 0 : uRing.value.w + dt * RING;
      }
      if (!player) return;
      const p = player.position;
      const [was, is] = [before.length() < radius, p.length() < radius];
      if (isKnown && was !== is && before.distanceTo(p) < JUMP) pass(p, is, tell);
      before.copy(p);
      isKnown = true;
      if (!is || (warmIn -= dt) > 0) return;
      warmIn = WARMS;
      tell('warm', { strength: clamp(1 - exp(-(radius - p.length()) / STILL.from)) * WARMS });
    },
    room: (p) => WALL + abs(p.length() - radius),
    dispose: () => disposeGroup(group),
  };
}
