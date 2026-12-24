// Small pictures of the three skies, drawn as SVG.
import { max, min, sin } from '../../core/math.js';
import { createRandom } from '../../core/random.js';
import { LINKS, STARS } from '../../data/constellation.js';
import { make } from '../page/elements.js';

export const VOYAGE_IDS = ['cetus', 'solar', 'endless'];
const PICTURE = { width: 320, height: 200 };

/** a function that puts places of any size into the picture, seen from above, with room at the edges */
export function fit(points, { width, height } = PICTURE, edge = 26) {
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  const [left, right, top, bottom] = [min(...xs), max(...xs), min(...zs), max(...zs)];
  const k = min((width - edge * 2) / max(right - left, 1), (height - edge * 2) / max(bottom - top, 1));
  return (p) => [width / 2 + (p.x - (left + right) / 2) * k, height / 2 + (p.z - (top + bottom) / 2) * k];
}
/** @param {number[]} from @param {number[]} to */
export const line = ([x1, y1], [x2, y2]) => make('line', { x1, y1, x2, y2 });
/** @param {number[]} place @param {number | string} r */
export const star = ([cx, cy], r, name = 'star') => make('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r, class: name });
/** the lines between the stars of the Whale */
export const drawLinks = (svg, place) => svg.append(...LINKS.map(([a, b]) => line(place(STARS[a].at), place(STARS[b].at))));

function drawDust(svg, random, count) {
  for (let i = 0; i < count; i++) {
    const dot = star([random.span(0, PICTURE.width), random.span(0, PICTURE.height)], random.span(0.4, 1.1).toFixed(2), 'dust');
    dot.setAttribute('fill', `rgba(246,240,255,${random.span(0.25, 0.8).toFixed(2)})`);
    svg.append(dot);
  }
}
const DRAW = {
  /** the real constellation */
  cetus(svg) {
    const place = fit(Object.values(STARS).map((s) => s.at));
    drawLinks(svg, place);
    svg.append(...Object.values(STARS).map((s) => star(place(s.at), s.main ? 5 : 2.8)));
  },
  /** the Sun at the left edge and the paths of its planets */
  solar(svg) {
    const sizes = [2.6, 4, 4.2, 3.2, 9.5, 8, 5.6, 5.4];
    const colours = ['#cbb7a6', '#ffd9a0', '#6fc6ff', '#ff8a5c', '#ffc59a', '#ffe0a8', '#a8f0ee', '#6d8dff'];
    svg.append(make('circle', { cx: -34, cy: 100, r: 66, fill: 'url(#sunset)' }));
    sizes.forEach((r, i) => {
      const far = 92 + i * 31 + (i > 3 ? 12 : 0);
      const angle = sin(i * 2.4) * 0.42;
      svg.append(make('circle', { cx: -34, cy: 100, r: far, fill: 'none', stroke: 'rgba(207,192,245,.28)' }));
      svg.append(make('circle', { cx: -34 + far * Math.cos(angle), cy: 100 + far * sin(angle), r, fill: colours[i] }));
    });
  },
  /** every number has its own figure of stars */
  endless(svg, seed) {
    const random = createRandom(seed);
    const count = 7 + ((random() * 5) | 0);
    const stars = Array.from({ length: count }, (_, i) => [24 + ((i + random.span(0.15, 0.85)) / count) * 272, random.span(30, 170)]);
    for (let i = 1; i < count; i++) svg.append(line(stars[i - 1], stars[i]));
    const [a, b] = [random.pick(stars), random.pick(stars)];
    if (a !== b) svg.append(line(a, b));
    for (const s of stars) svg.append(star(s, random.span(2.6, 5.4).toFixed(1)));
  },
};
export function drawSky(svg, voyage, seed) {
  svg.setAttribute('viewBox', `0 0 ${PICTURE.width} ${PICTURE.height}`);
  svg.replaceChildren();
  drawDust(svg, createRandom(seed * 7 + VOYAGE_IDS.indexOf(voyage)), 46);
  DRAW[voyage](svg, seed);
}
