// The voyage from above: worlds, phenomena, you, and the entry of the logbook that is open. In the solar system also the orbits of the planets.
// A mark can be clicked, and leads to its entry.
import { atan2, clamp, hypot, max, min, PI } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { drawWhale } from '../../world/constellation/whale.js';
import { make } from '../page/elements.js';
import { here } from '../page/voyage.js';
import { drawLinks, fit, star } from './skies.js';

const EDGE = 24; // pixels that stay free around everything
const RIM = { any: 9, sun: 14 }; // whatever lies farther out than the picture reaches stands this close to its rim
const WANDERS = 1.2; // you too, when you are so many times as far out as everything else
const REACH = 15; // pixels around a mark that belong to it, so that a finger can hit it

const DIAMOND = 'm0-5 5 5-5 5-5-5z';
/** the great sun: its upper half, and two slices below that */
const SUN = 'm-10 0a10 10 0 0 1 20 0zm.2 2h19.6l-1 2.6h-17.6zm2 4.4h15.6l-2 1.8h-11.6z';

const isPlaced = (entry) => entry.position;
const farOut = ({ position: { x, y, z } }) => hypot(x, y, z);
const brightness = (entry) => (entry.bright ? 'bright' : entry.known ? 'known' : entry.heard ? 'heard' : 'unknown');

/** The whale of the constellation around her stars. awake: how much of her is, 0..1. The more it is, the brighter she shines */
function outline(svg, strokes, onMap, awake) {
  const d = strokes.map(({ points }) => 'M' + points.map((p) => onMap(p).map((n) => n.toFixed(1))).join('L')).join('');
  svg.append(make('path', { d, class: awake < 1 ? 'whale stone' : 'whale', style: `opacity: ${(0.4 + 0.6 * awake).toFixed(2)}` }));
}

/** What has to be in the picture. Among planets it reaches as far as they do. A probe beyond them all would make everything else tiny, and so would the great sun */
function reachOf(bodies, things, isAmongPlanets) {
  if (isAmongPlanets) return bodies;
  const marks = [...bodies, ...things.filter(({ isBeyond }) => !isBeyond)];
  const farthest = max(...marks.map(farOut));
  const isLost = marks.length && here.position && farOut(here) > farthest * WANDERS;
  return here.position && !isLost ? [...marks, here] : marks;
}

/** width in real pixels, so that the marks stay as large on a phone as on a desk. pick(entry) hears which mark was clicked. whale: draws her too, see outline() */
export function drawChart({ width, worlds, phenomena, open, pick, whale = null }) {
  const size = { width: max(300, width), height: clamp(min(max(300, width) * 0.5, innerHeight * 0.46), 170, 380) };
  const [bodies, things] = [worlds.filter(isPlaced), phenomena.filter(isPlaced)];
  const { ways = [] } = here.voyage;
  const reach = reachOf(bodies, things, ways.length > 0);
  const strokes = whale === null ? [] : drawWhale();
  const onMap = fit([...reach.map((e) => e.position), ...strokes.flatMap(({ points }) => points)], size, whale === null ? EDGE : RIM.any);
  const place = (position, rim = RIM.any) => {
    const [x, y] = onMap(position);
    return [clamp(x, rim, size.width - rim), clamp(y, rim, size.height - rim)];
  };
  const placeOf = ({ position, isBeyond }) => place(position, isBeyond ? RIM.sun : RIM.any);
  const svg = make('svg', {
    class: 'chart',
    viewBox: `0 0 ${size.width} ${size.height}`,
    role: 'img',
    'aria-label': texts.logbook.chart,
  });
  if (strokes.length) outline(svg, strokes, onMap, whale);
  if (here.voyage.id === 'cetus') drawLinks(svg, place);
  for (const way of ways)
    svg.append(make('polygon', { points: way.map((p) => onMap(p).map((n) => n.toFixed(1))).join(' '), class: 'way' }));
  const largest = max(...bodies.map((w) => w.radius ?? 1));
  for (const w of bodies) svg.append(star(place(w.position), (3.4 + (5 * (w.radius ?? 0)) / largest).toFixed(1), brightness(w)));
  for (const t of things) {
    const [x, y] = placeOf(t);
    svg.append(make('path', { d: `M${x} ${y}${t.isBeyond ? SUN : DIAMOND}`, class: brightness(t) }));
  }
  if (open?.position) svg.append(star(placeOf(open), 13, 'picked'));
  if (here.position) {
    const [x, y] = place(here.position);
    const angle = (atan2(here.forward.z, here.forward.x) * 180) / PI;
    svg.append(make('path', { d: 'M11 0-7 7-3 0-7-7Z', class: 'me', transform: `translate(${x} ${y}) rotate(${angle})` }));
  }
  for (const entry of [...bodies, ...things]) {
    const spot = star(placeOf(entry), REACH, 'spot');
    if (entry.known || entry.heard) spot.append(make('title', {}, entry.name));
    spot.addEventListener('click', () => pick(entry));
    svg.append(spot);
  }
  return svg;
}
