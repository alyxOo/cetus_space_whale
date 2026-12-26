// The two markers in space: where to go, and who is listening. Both keep off whatever else stands on the display.
import { abs, atan2, clamp, damp, max, min, round } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { allOf, at, createLabel, restart, setClass } from '../page/elements.js';
import { roundFar } from '../page/voyage.js';

/** what a marker may not cover. arrival: the big name of a place, pads: the buttons for thumbs, talk: the name of whoever listens */
const OTHERS = { arrival: '#arrival', lesson: '#lesson', news: '#news', company: '#company', pads: '#pads', talk: '#talk p' };
const DOTS = 18; // pixels that the dots of whoever listens hang below the name
const LOOKS = 0.25; // seconds until it looks again where all of them are, if none has come or gone
const FOLLOWS = 9; // how quickly it steps aside, per second
const JUMP = 60000; // units a second. Nobody swims as fast as that, so you have come out of a wormhole
/**
 * How far the parts of a marker reach from its place, in pixels, as display.css puts them. arrow: to all sides. beside: the words to the right or the left of an
 * arrow, near: those above or below one, and below a mark that you have picked, under: those below or above any other. gap: free room before the next thing,
 * edge: and to the edge of the screen
 */
const REACH = { arrow: 15, beside: 24, near: 22, under: 14, gap: 7, edge: 8 };
const move = (element, x, y) => (element.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
/** from -1..1 to pixels */
const toPixels = ({ x, y }) => [(x * 0.5 + 0.5) * innerWidth, (0.5 - y * 0.5) * innerHeight];
const hits = (a, b) => !!b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const isHigh = (box) => box.top < innerHeight / 2;

/**
 * Where all the others are, as boxes on the screen, null for whatever is not there, and how large the words of the marker itself are. The page is only asked
 * now and then, because that costs time
 * @param {HTMLElement} words
 */
function createLook(words) {
  const others = Object.entries(OTHERS).map(([name, selector]) => ({ name, element: allOf(selector)[0] }));
  const isAway = ({ element }) => element.classList.contains('away');
  const boxes = /** @type {any} */ (Object.fromEntries(others.map(({ name }) => [name, null])));
  const size = { half: 0, high: 0 };
  let before = 0; // which of them were away, one digit each
  let lookIn = 0;
  return (dt) => {
    const now = others.reduce((digits, other) => digits * 2 + Number(isAway(other)), 0);
    if ((lookIn -= dt) > 0 && now === before) return { boxes, size };
    [lookIn, before] = [LOOKS, now];
    for (const other of others) {
      const { left, right, top, bottom } = other.element.getBoundingClientRect();
      const isThere = right > left && !isAway(other);
      boxes[other.name] = isThere ? { left, right, top, bottom: bottom + (other.name === 'talk' ? DOTS : 0) } : null;
    }
    Object.assign(size, { half: words.offsetWidth / 2, high: words.offsetHeight });
    return { boxes, size };
  };
}
/** so far to the side that a name does not end at the edge of the screen */
const keepInside = (x, half) => clamp(x, half + REACH.edge, innerWidth - half - REACH.edge);

/**
 * The part of the screen in which a marker does not cover the buttons, the song and the names of your company. The buttons for thumbs lie across a phone that is
 * held upright. On any other screen they only take a corner of it, and the names always take the one at the left: whatever lies below such a point and beyond it.
 * beyond: 1 to the right of it, -1 to the left
 */
function findRoom({ pads, company }, { half, high }) {
  const isLow = innerHeight < 500;
  const isAcross = !!pads && innerWidth < 760 && !isLow;
  const bottom = isAcross ? pads.top - 20 : innerHeight - (isLow ? 100 : 128);
  const corners = [];
  if (pads && !isAcross) corners.push({ x: pads.left - half - REACH.edge, y: pads.top - 32, beyond: 1 });
  const off = REACH.arrow + REACH.gap;
  if (company) corners.push({ x: company.right + off, y: company.top - max(off, high / 2 + REACH.gap), beyond: -1 });
  return { left: 34, right: innerWidth - 34, top: isLow ? 86 : 96, bottom, corners };
}
const isTaken = ({ x, y, beyond }, spot) => (spot.x - x) * beyond > 0 && spot.y > y;
/** where the line from the middle toward a point leaves the room. behind: then x and y only tell the direction to turn to */
function slideToEdge(room, target, x, y) {
  const middle = { x: innerWidth / 2, y: (room.top + room.bottom) / 2 };
  const dx = (target.behind ? target.x : x - middle.x) || 0.001;
  const dy = (target.behind ? -target.y : y - middle.y) || 0.001;
  const across = (dx > 0 ? room.right - middle.x : middle.x - room.left) / abs(dx);
  const down = (dy > 0 ? room.bottom - middle.y : middle.y - room.top) / abs(dy);
  let k = min(across, down);
  const spotNow = () => ({ x: middle.x + dx * k, y: middle.y + dy * k });
  const corner = room.corners.find((one) => isTaken(one, spotNow()));
  if (corner) k = max((corner.x - middle.x) / dx, corner.y > middle.y ? (corner.y - middle.y) / dy : 0);
  const edge = { ...spotNow(), angle: atan2(dy, dx), side: '' };
  const isBesideNames = corner?.beyond < 0; // its words have room to the right of it
  edge.side = isBesideNames || edge.x < room.left + 2 ? 'left' : edge.x > room.right - 2 ? 'right' : dy < 0 ? 'top' : 'bottom';
  if (edge.side === 'top' || edge.side === 'bottom') edge.x = clamp(edge.x, room.left + 80, room.right - 80);
  return edge;
}

/** the box of its words, where display.css puts them. isOver: above a mark in the picture instead of below it */
function boxOfWords({ x, y, side, isPicked }, { half, high }, isOver = false) {
  const { beside, near, under } = REACH;
  const middle = side === 'left' ? x + beside + half : side === 'right' ? x - beside - half : keepInside(x, half);
  let top = y + (side === 'top' || isPicked ? near : under);
  if (side === 'left' || side === 'right') top = y - high / 2;
  else if (side === 'bottom') top = y - near - high;
  else if (isOver) top = y - under - high;
  return { left: middle - half, right: middle + half, top, bottom: top + high };
}
/** how many pixels an arrow at the edge has to go down or up, so that a lesson or the news do not lie over it */
function wayAside(spot, size, { lesson, news }) {
  const { x, y, side } = spot;
  const { arrow, gap } = REACH;
  const words = boxOfWords(spot, size);
  const own = { left: x - arrow, right: x + arrow, top: y - arrow, bottom: y + arrow };
  const all = { left: min(own.left, words.left) - gap, right: max(own.right, words.right) + gap };
  const isBeside = (box) => all.left < box.right && all.right > box.left;
  // at the sides it only has to go down when its tip is covered. Its words can do without, see stepBack()
  const above = [lesson, news].filter((box) => box && isHigh(box) && (side === 'top' ? isBeside(box) : hits(own, box)));
  if (above.length) return max(0, ...above.map((box) => box.bottom + arrow + gap - y));
  if (side === 'top' || side === 'right') return 0;
  const reach = max(own.bottom, words.bottom) - y + gap;
  return news && !isHigh(news) && isBeside(news) ? min(0, news.top - reach - y) : 0;
}

/** Inside the picture it stands under the world, outside it slides along the edge with an arrow */
export function createTarget() {
  const target = at('target');
  const words = target.querySelector('p');
  const look = createLook(words);
  const arrow = target.querySelector('.arrow');
  const setName = createLabel(target.querySelector('b'));
  const setFar = createLabel(target.querySelector('span'));
  const goal = { name: '', distance: 0, closing: 0, wait: 0 }; // closing: how fast it comes closer, units a second
  let aside = 0; // pixels that an arrow has gone down for something else

  function tellDistance(dt, { name, distance }) {
    if (goal.name !== name) Object.assign(goal, { name, distance, closing: 0, wait: 0 });
    const closer = dt > 0 ? (goal.distance - distance) / dt : goal.closing;
    if (abs(closer) > JUMP) Object.assign(goal, { closing: 0, wait: 0 });
    else goal.closing = damp(goal.closing, closer, 1.5, dt);
    goal.distance = distance;
    if ((goal.wait -= dt) > 0) return;
    goal.wait = 0.25;
    const seconds = distance / max(goal.closing, 1);
    const far = texts.hud.fathoms(roundFar(distance));
    setFar(goal.closing > 20 && seconds > 3 && seconds < 100 ? `${far}, ${texts.hud.soon(round(seconds))}` : far);
  }
  function place(dt, t) {
    const { boxes, size } = look(dt);
    const room = findRoom(boxes, size);
    const [x, y] = toPixels(t);
    const isFree = !room.corners.some((corner) => isTaken(corner, { x, y }));
    const isInside = !t.behind && x > room.left + 26 && x < room.right - 26 && y > room.top && y < room.bottom - 48 && isFree;
    const spot = isInside ? { x, y, angle: 0, side: '', isPicked: t.picked } : slideToEdge(room, t, x, y);
    target.classList.toggle('edge', !isInside);
    if (!isInside) arrow.style.transform = `rotate(${spot.angle}rad)`;
    if (target.dataset.side !== spot.side) target.dataset.side = spot.side;
    aside = damp(aside, isInside ? 0 : wayAside(spot, size, boxes), FOLLOWS, dt);
    spot.y += aside;
    stepBack(spot, size, boxes);
    move(target, spot.x, spot.y);
  }
  /** where there is no way aside its words go to the other side of it, or away */
  function stepBack(spot, size, { arrival, ...others }) {
    const boxes = Object.values(others).filter(Boolean);
    const isOver = !spot.side && boxes.some((box) => !isHigh(box) && hits(boxOfWords(spot, size), box));
    const box = boxOfWords(spot, size, isOver);
    setClass(target, 'over', isOver);
    setClass(
      target,
      'covered',
      boxes.some((other) => hits(box, other)),
    );
    setClass(target, 'under', hits(box, arrival)); // all of it goes away for the big name of a place
    const shift = spot.side === 'left' || spot.side === 'right' ? 0 : keepInside(spot.x, size.half) - spot.x;
    words.style.setProperty('--shift', `${shift.toFixed(1)}px`);
  }
  return {
    update(dt, t) {
      if (target.hidden !== !t) target.hidden = !t;
      if (!t) return void (goal.name = '');
      setName(t.name);
      setClass(target, 'picked', t.picked);
      setClass(target, 'found', t.isFound);
      tellDistance(dt, t);
      place(dt, t);
    },
  };
}

/** the animal that would hear you, with dots for how much it trusts you */
export function createTalk() {
  const talk = at('talk');
  const look = createLook(talk.querySelector('p'));
  const setName = createLabel(talk.querySelector('b'));
  const dots = [...talk.querySelectorAll('.trust i')];
  return {
    rejoice: () => restart(talk, 'glad'),
    update(dt, t) {
      if (talk.hidden !== !t) talk.hidden = !t;
      if (!t) return;
      setName(t.name);
      dots.forEach((dot, i) => dot.classList.toggle('on', t.trust * 3 > i + 0.5));
      const { boxes, size } = look(dt);
      const [x, y] = [keepInside(toPixels(t)[0], size.half), clamp(toPixels(t)[1], 120, innerHeight - 120)];
      // it stands above its place, and so also above the buttons for thumbs and the names of your company
      const [left, right] = [x - size.half, x + size.half];
      const below = [boxes.pads, boxes.company].filter((box) => box && right > box.left && left < box.right);
      const foot = min(y, ...below.map((box) => box.top));
      const isCovered = [boxes.lesson, boxes.news].some((box) => hits({ left, right, top: foot - 30 - size.high, bottom: foot - 12 }, box));
      setClass(talk, 'covered', isCovered);
      move(talk, x, foot);
    },
  };
}
