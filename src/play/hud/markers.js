// The two markers in space: where to go, and who is listening.
import { abs, atan2, clamp, damp, max, min, round } from '../../core/math.js';
import { texts } from '../../data/texts.js';
import { at, createLabel, restart, setClass } from '../page/elements.js';
import { roundFar } from '../page/voyage.js';

const NEWS_ENDS = 176; // pixels from the top. Above it the news of a phone lies over the name of a world, see display.css
/**
 * A lesson hangs at the top as well, and at the left stand the names of those who swim with you. A mark keeps off both. gap: pixels between an arrow and a lesson,
 * high, wide: how far its own words reach from it, looks: seconds until it looks again where those two are
 */
const ASIDE = { gap: 22, high: 30, wide: 90, looks: 0.25, follows: 9 };
const move = (element, x, y) => (element.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`);
/** from -1..1 to pixels */
const toPixels = ({ x, y }) => [(x * 0.5 + 0.5) * innerWidth, (0.5 - y * 0.5) * innerHeight];

/** the part of the screen in which a marker does not cover the buttons and the song */
function findRoom() {
  const isLow = innerHeight < 500;
  const hasPads = document.body.dataset.device === 'touch' && innerWidth < 760;
  return { left: 34, right: innerWidth - 34, top: isLow ? 70 : 96, bottom: innerHeight - (isLow ? 84 : hasPads ? 290 : 128) };
}
/** where the line from the middle toward a point leaves the room. behind: then x and y only tell the direction to turn to */
function slideToEdge(room, target, x, y) {
  const middle = { x: innerWidth / 2, y: (room.top + room.bottom) / 2 };
  const dx = (target.behind ? target.x : x - middle.x) || 0.001;
  const dy = (target.behind ? -target.y : y - middle.y) || 0.001;
  const across = (dx > 0 ? room.right - middle.x : middle.x - room.left) / abs(dx);
  const down = (dy > 0 ? room.bottom - middle.y : middle.y - room.top) / abs(dy);
  const k = min(across, down);
  const edge = { x: middle.x + dx * k, y: middle.y + dy * k, angle: atan2(dy, dx), side: '' };
  edge.side = edge.x < room.left + 2 ? 'left' : edge.x > room.right - 2 ? 'right' : dy < 0 ? 'top' : 'bottom';
  if (edge.side === 'top' || edge.side === 'bottom') edge.x = clamp(edge.x, room.left + 80, room.right - 80);
  return edge;
}

/** how many pixels an arrow at the edge steps down below a lesson, or up over the names of your company, and whether the words of a mark in the picture have to */
function createStepAside() {
  const [lesson, company] = [at('lesson'), at('company')];
  const boxes = { lesson: null, company: null };
  let lookIn = 0;
  let aside = 0;
  return (dt, { x, y, side }) => {
    if ((lookIn -= dt) <= 0) {
      lookIn = ASIDE.looks;
      boxes.lesson = lesson.classList.contains('away') ? null : lesson.getBoundingClientRect();
      boxes.company = company.hidden ? null : company.getBoundingClientRect();
    }
    const { lesson: above, company: below } = boxes;
    const isUnder = above && side === 'top' && x > above.left - ASIDE.gap && x < above.right + ASIDE.gap;
    const isOver = below && side !== 'right' && x - ASIDE.wide < below.right && y + (side ? ASIDE.high : 2 * ASIDE.high) > below.top;
    const goal = isUnder ? max(0, above.bottom + ASIDE.gap - y) : isOver && side ? below.top - ASIDE.high - y : 0;
    aside = damp(aside, goal, ASIDE.follows, dt);
    return { aside, isOver: isOver && !side };
  };
}

/** Inside the picture it stands under the world, outside it slides along the edge with an arrow */
export function createTarget() {
  const target = at('target');
  const stepAside = createStepAside();
  const arrow = target.querySelector('.arrow');
  const setName = createLabel(target.querySelector('b'));
  const setFar = createLabel(target.querySelector('span'));
  const goal = { name: '', distance: 0, closing: 0, wait: 0 }; // closing: how fast it comes closer, units a second

  function tellDistance(dt, { name, distance }) {
    if (goal.name !== name) Object.assign(goal, { name, distance, closing: 0, wait: 0 });
    if (dt > 0) goal.closing = damp(goal.closing, (goal.distance - distance) / dt, 1.5, dt);
    goal.distance = distance;
    if ((goal.wait -= dt) > 0) return;
    goal.wait = 0.25;
    const seconds = distance / max(goal.closing, 1);
    const far = texts.hud.fathoms(roundFar(distance));
    setFar(goal.closing > 20 && seconds > 3 && seconds < 100 ? `${far}, ${texts.hud.soon(round(seconds))}` : far);
  }
  function place(dt, t) {
    const room = findRoom();
    const [x, y] = toPixels(t);
    const isInside = !t.behind && x > room.left + 26 && x < room.right - 26 && y > room.top && y < room.bottom - 40;
    const spot = isInside ? { x, y, angle: 0, side: '' } : slideToEdge(room, t, x, y);
    target.classList.toggle('edge', !isInside);
    if (!isInside) arrow.style.transform = `rotate(${spot.angle}rad)`;
    if (target.dataset.side !== spot.side) target.dataset.side = spot.side;
    setClass(target, 'high', spot.y < NEWS_ENDS);
    const { aside, isOver } = stepAside(dt, spot);
    setClass(target, 'over', isOver);
    move(target, spot.x, spot.y + aside);
  }
  return {
    update(dt, t) {
      if (target.hidden !== !t) target.hidden = !t;
      if (!t) return void (goal.name = '');
      setName(t.name);
      setClass(target, 'picked', t.picked);
      tellDistance(dt, t);
      place(dt, t);
    },
  };
}

/** the animal that would hear you, with dots for how much it trusts you */
export function createTalk() {
  const talk = at('talk');
  const setName = createLabel(talk.querySelector('b'));
  const dots = [...talk.querySelectorAll('.trust i')];
  return {
    rejoice: () => restart(talk, 'glad'),
    update(t) {
      if (talk.hidden !== !t) talk.hidden = !t;
      if (!t) return;
      setName(t.name);
      dots.forEach((dot, i) => dot.classList.toggle('on', t.trust * 3 > i + 0.5));
      const [x, y] = toPixels(t);
      move(talk, clamp(x, 90, innerWidth - 90), clamp(y, 120, innerHeight - 120));
    },
  };
}
