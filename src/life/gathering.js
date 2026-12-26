// Small life gathers around something: a planet you are close to, a cloud, a landmark. In the empty dark there is nothing.

/**
 * The closest of these places, or null if none is within `reach` units.
 * @typedef {object} Place
 * @property {import('three').Vector3} position
 * @property {number} radius
 * @property {import('../world/bodies/record.js').Body} [body] the planet, if it is one
 *
 * @param {{ bodies: any[], clouds: Place[] }} world
 * @param {Place[]} landmarks
 * @param {import('three').Vector3} eye
 * @param {number} reach
 * @returns {Place | null}
 */
export function gatheringPlace(world, landmarks, eye, reach) {
  let best = null;
  let least = reach;
  const consider = (position, radius, body) => {
    const d = position.distanceTo(eye) - radius;
    if (d >= least) return;
    least = d;
    best = { position, radius, body };
  };
  for (const body of world.bodies) if (body.kind !== 'star') consider(body.position, body.radius, body);
  for (const cloud of world.clouds) consider(cloud.position, cloud.radius);
  for (const landmark of landmarks) consider(landmark.position, landmark.radius);
  return best;
}
