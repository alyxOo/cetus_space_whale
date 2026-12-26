// The voyage from above: worlds, phenomena, you, and the entry of the logbook that is open. In the solar system also the orbits of the planets.
// A mark can be clicked, and leads to its entry.
import { atan2, clamp, max, min, PI } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { make } from '../page/elements.js';
import { here } from '../page/voyage.js';
import { drawLinks, fit, star } from './skies.js';

const EDGE = 24; // pixels that stay free around everything
const RIM = 9; // whatever lies farther out than the picture reaches stands this close to its rim
const REACH = 15; // pixels around a mark that belong to it, so that a finger can hit it

const isPlaced = (entry) => entry.position;
const brightness = (entry) => (entry.bright ? 'bright' : entry.known ? 'known' : entry.heard ? 'heard' : 'unknown');

/** width in real pixels, so that the marks stay as large on a phone as on a desk. pick(entry) hears which mark was clicked */
export function drawChart({ width, worlds, phenomena, open, pick }) {
  const size = { width: max(300, width), height: clamp(min(max(300, width) * 0.5, innerHeight * 0.46), 170, 380) };
  const [bodies, things] = [worlds.filter(isPlaced), phenomena.filter(isPlaced)];
  const { ways = [] } = here.voyage;
  // among planets the picture reaches as far as they do. A probe beyond them all would make everything else tiny
  const reach = ways.length ? bodies : [...bodies, ...things, ...(here.position ? [here] : [])];
  const onMap = fit(
    reach.map((e) => e.position),
    size,
    EDGE,
  );
  const place = (position) => {
    const [x, y] = onMap(position);
    return [clamp(x, RIM, size.width - RIM), clamp(y, RIM, size.height - RIM)];
  };
  const svg = make('svg', {
    class: 'chart',
    viewBox: `0 0 ${size.width} ${size.height}`,
    role: 'img',
    'aria-label': texts.logbook.chart,
  });
  if (here.voyage.id === 'cetus') drawLinks(svg, place);
  for (const way of ways)
    svg.append(make('polygon', { points: way.map((p) => onMap(p).map((n) => n.toFixed(1))).join(' '), class: 'way' }));
  const largest = max(...bodies.map((w) => w.radius ?? 1));
  for (const w of bodies) svg.append(star(place(w.position), (3.4 + (5 * (w.radius ?? 0)) / largest).toFixed(1), brightness(w)));
  for (const t of things) {
    const [x, y] = place(t.position);
    svg.append(make('path', { d: `M${x} ${y - 5}L${x + 5} ${y}L${x} ${y + 5}L${x - 5} ${y}Z`, class: brightness(t) }));
  }
  if (open?.position) svg.append(star(place(open.position), 13, 'picked'));
  if (here.position) {
    const [x, y] = place(here.position);
    const angle = (atan2(here.forward.z, here.forward.x) * 180) / PI;
    svg.append(make('path', { d: 'M11 0-7 7-3 0-7-7Z', class: 'me', transform: `translate(${x} ${y}) rotate(${angle})` }));
  }
  for (const entry of [...bodies, ...things]) {
    const spot = star(place(entry.position), REACH, 'spot');
    if (entry.known || entry.heard) spot.append(make('title', {}, entry.name));
    spot.addEventListener('click', () => pick(entry));
    svg.append(spot);
  }
  return svg;
}
