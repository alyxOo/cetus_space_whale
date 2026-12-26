// How far a voyage has come, as the sun of the game: it has one stripe for every world, and those that are done shine, from the bottom up.
// The animal that you are swims in front of it.
import { cos, floor, lerp, max, min, PI } from '../../core/math.js';
import { make } from '../page/elements.js';

const DISC = { x: 120, y: 78, r: 74 };
const GAPS = [0.5, 0.16]; // share of a stripe that is left free, at the bottom and at the top, as on every sun of this kind
const MOST = 36; // with more worlds several of them share a stripe

/** a sun as SVG. done and total: worlds, species: who swims before it */
export function drawSun({ done, total, species }) {
  const count = max(1, min(MOST, total));
  const lit = done > 0 ? max(1, floor((done / total) * count + 1e-6)) : 0; // whoever has woken one world sees a stripe shine
  const high = (DISC.r * 2) / count;
  const stripes = Array.from({ length: count }, (_, i) => {
    const gap = lerp(GAPS[0], GAPS[1], (1 - cos((PI * i) / count)) / 2);
    const y = DISC.y + DISC.r - high * (i + 1 - gap / 2);
    const place = { x: DISC.x - DISC.r, y: y.toFixed(2), width: DISC.r * 2, height: (high * (1 - gap)).toFixed(2) };
    return make('rect', { ...place, class: i < lit ? 'lit' : null });
  });
  return make(
    'svg',
    { class: 'sun', viewBox: '0 0 240 160' },
    make('g', { 'clip-path': 'url(#disc)' }, ...stripes),
    make('use', { href: '#shape-' + species, x: 8, y: 54, width: 224, height: 82 }),
  );
}
