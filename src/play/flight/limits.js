// How far out one can swim: a ball around the middle of the voyage, and from there a road to the great sun behind it all, if there is one that can be reached.
import { EDGE } from '../../config.js';
import { clamp, lerp, v3 } from '../../core/math.js';

const AROUND = 1.35; // radii of the sun. So far from its middle the current turns one round
const HALVES = 16; // how often the way there is cut in half to find the end of the sky

/** voyage: see data/voyages.js, sun: its place and its size */
export function createLimits({ edge = EDGE, sun }) {
  const isReached = sun?.style === 'sliced'; // our own Sun stands in the middle of its voyage
  const away = isReached ? sun.position.length() : 0;
  const toSun = isReached ? sun.position.clone().normalize() : v3();
  const wide = isReached ? sun.radius * AROUND : 0;
  const a = v3();
  /** the road is as wide as the ball where it begins, and at the sun as wide as the space around that */
  const isOnRoad = (p) => {
    const along = p.dot(toSun);
    return along > 0 && along < away && a.copy(p).addScaledVector(toSun, -along).length() < lerp(edge, wide, along / away);
  };
  const limits = {
    isIn: (p) => p.length() <= edge || (isReached && (isOnRoad(p) || p.distanceTo(sun.position) <= wide)),
    /** a place inside to turn to from out there */
    back: (p, out) => (isReached ? out.copy(toSun).multiplyScalar(clamp(p.dot(toSun), 0, away)) : out.set(0, 0, 0)),
    /** moves a place that somebody has pointed at to where one can swim */
    hold(p) {
      if (limits.isIn(p)) return p;
      const middle = limits.back(p, v3());
      const way = p.clone().sub(middle);
      let [inside, outside] = [0, 1]; // shares of that way, closer and closer to the end of the sky
      for (let i = 0; i < HALVES; i++) {
        const half = (inside + outside) / 2;
        if (limits.isIn(p.copy(middle).addScaledVector(way, half))) inside = half;
        else outside = half;
      }
      return p.copy(middle).addScaledVector(way, inside);
    },
  };
  return limits;
}
