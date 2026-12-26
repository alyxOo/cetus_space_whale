// Specks that are everywhere fill a box that is repeated for ever, and only the one around the eye is drawn.
// Where the eye is within that box has to be worked out here: far out in space the numbers of a graphics card are too rough for it.

const within = (x, wide) => x - Math.floor(x / wide) * wide;
/** writes the place of the camera within a box of this width, repeated from the origin on, to `out` */
export function withinBox(out, { matrixWorld: { elements } }, wide) {
  return out.set(within(elements[12], wide), within(elements[13], wide), within(elements[14], wide));
}
