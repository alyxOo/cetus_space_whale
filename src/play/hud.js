// What you see while you swim: the song, the mouth that fills it, markers in space, names, news and lessons.
// It only reads the game. Everything that happens on the page while swimming is drawn here, except the aim and the finger (input.js).
import { abs, atan2, bump, clamp, damp, max, min, PI, round, sin } from '../core/math.js';
import { prefs, store } from '../core/store.js';
import { SPECIES } from '../data/species.js';
import { pieces, texts } from '../data/texts.js';
import { state } from './state.js';

const LESSON_SHOWS = 22; // seconds until a lesson that nobody follows steps back
const LESSON_RESTS = 45; // and until it may come again
const NEWS_MINIMUM = 1.5; // seconds that a line of news stays at least, even if the next one waits
const ARRIVAL_SHOWS = 5.5;
const HEADS = { bluewhale: 'baleen', humpback: 'baleen', spermwhale: 'toothed', orca: 'toothed', dolphin: 'toothed', narwhal: 'toothed' };

/** the voyage that is loaded and where you are in it, for everything on the page. menus.setVoyage() and update() keep it fresh */
export const here = { voyage: null, phenomena: [], position: null, forward: null };

const at = (id) => document.getElementById(id);
const setClass = (element, name, on) => element.classList.contains(name) !== !!on && element.classList.toggle(name, !!on);
/** follows a path like 'title.start' into the texts */
const textAt = (path) => path.split('.').reduce((branch, key) => branch[key], texts);

/** Writes every word into the page that index.html only names */
export function fillTexts() {
  for (const e of document.querySelectorAll('[data-text]')) e.textContent = textAt(e.dataset.text);
  for (const e of document.querySelectorAll('[data-label]')) {
    e.setAttribute('aria-label', textAt(e.dataset.label));
    if (e.tagName === 'BUTTON') e.title = textAt(e.dataset.label);
  }
}

/** 'Tap [Space] to call' with real key caps */
export function writeWithKeys(element, line) {
  element.replaceChildren(
    ...pieces(line).map((piece) => {
      if (piece.text) return piece.text;
      const cap = document.createElement('kbd');
      cap.textContent = piece.key;
      return cap;
    }),
  );
}

export const isSleeper = (body, voyage) => body.sleeps ?? voyage.id !== 'solar';
/** How many worlds of a voyage are done. Where worlds sleep, waking them counts, elsewhere it is enough to have been there */
export function countWorlds(voyage, { awake, visited } = state) {
  const sleepers = voyage.bodies.filter((body) => isSleeper(body, voyage));
  const list = sleepers.length ? sleepers : voyage.bodies;
  const found = sleepers.length ? awake : visited;
  return { done: list.filter((body) => found.has(body.id)).length, total: list.length };
}

/**
 * The song as a line of bars, shaped like a phrase of a real humpback song: two long moans, a row of grunts, a rising call.
 * It fills from the left. draw(share, ...) paints it, share 0..1
 */
export function createWave(canvas, bars = 50) {
  const pen = canvas.getContext('2d');
  const heights = Array.from({ length: bars }, (_, i) => {
    const t = i / (bars - 1);
    const moans = bump(t, 0.13, 0.085) * 0.95 + bump(t, 0.35, 0.062) * 0.78;
    const grunts = t > 0.47 && t < 0.74 ? 0.26 + 0.42 * abs(sin(((t - 0.47) / 0.27) * 4 * PI)) : 0;
    const call = t > 0.76 ? 0.2 + 0.8 * ((t - 0.76) / 0.24) ** 1.4 : 0;
    return clamp(max(moans, grunts, call), 0.17, 1);
  });
  let width = 0;
  let height = 0;
  let colours = null;
  let last = '';
  const measure = () => {
    const box = canvas.getBoundingClientRect();
    const density = min(devicePixelRatio || 1, 2);
    const w = max(2, round(box.width * density));
    const h = max(2, round(box.height * density));
    if (w === width && h === height) return;
    canvas.width = width = w;
    canvas.height = height = h;
    colours = pen.createLinearGradient(0, 0, w, 0);
    for (const [stop, colour] of [
      [0, '#3fe9ff'],
      [0.36, '#8f7bff'],
      [0.62, '#ff2f92'],
      [0.84, '#ff7a48'],
      [1, '#ffd85f'],
    ])
      colours.addColorStop(stop, colour);
    last = '';
  };
  const drawBars = (style, wobble, time) => {
    const step = width / bars;
    pen.fillStyle = style;
    pen.beginPath();
    for (let i = 0; i < bars; i++) {
      const h = heights[i] * height * (1 - wobble * (0.28 + 0.28 * sin(time * 11 - i * 0.62)));
      const lean = h * 0.21;
      const x = i * step + step * 0.1;
      const y = (height - h) / 2;
      const w = step * 0.58;
      pen.moveTo(x + lean, y);
      pen.lineTo(x + w + lean, y);
      pen.lineTo(x + w, y + h);
      pen.lineTo(x, y + h);
    }
    pen.fill();
  };
  return {
    /** needed: 0..1 or null, how much of it wakes the world that listens. flow 0..1: krill streaming in */
    draw(share, { needed = null, singing = 0, flow = 0, time = 0 } = {}) {
      if (!canvas.isConnected || !canvas.offsetParent) return;
      measure();
      const still = singing < 0.02 && flow < 0.02;
      const mark = `${share.toFixed(3)} ${needed?.toFixed(3)}`;
      if (still && mark === last) return;
      last = still ? mark : '';
      pen.clearRect(0, 0, width, height);
      drawBars('rgba(207,192,245,.34)', singing, time);
      pen.save();
      pen.beginPath();
      pen.rect(0, 0, share * width, height);
      pen.clip();
      drawBars(colours, singing, time);
      pen.restore();
      if (flow > 0.02) {
        // small lights run from the mouth to where the song ends
        pen.fillStyle = '#fff2c9';
        for (let i = 0; i < 9; i++) {
          const t = (time * 0.75 + i / 9) % 1;
          const size = height * 0.055 * (0.6 + 0.8 * ((i * 0.37) % 1));
          pen.globalAlpha = flow * min(1, t * 5) * min(1, (1 - t) * 4);
          pen.beginPath();
          pen.arc(t * max(0.08, share) * width, height * (0.5 + 0.3 * sin(i * 2.4 + t * 5)), size, 0, PI * 2);
          pen.fill();
        }
        pen.globalAlpha = 1;
      }
      if (needed !== null && needed < 0.995) {
        const x = clamp(needed * width, 2, width - 2);
        pen.fillStyle = share >= needed - 0.002 ? '#ffd85f' : '#f6f0ff';
        pen.strokeStyle = 'rgba(11,4,36,.9)';
        pen.lineWidth = height * 0.06;
        pen.beginPath();
        pen.rect(x - height * 0.035, 0, height * 0.07, height);
        pen.stroke();
        pen.fill();
      }
    },
  };
}

/** shows a text only when it changed, because touching the page costs time */
function createLabel(element) {
  let shown = null;
  return (value) => {
    if (value === shown) return false;
    shown = value;
    element.textContent = value;
    return true;
  };
}

const FATHOM = 1.83 / 1.1; // units. The game counts in units of 1.1 metres and shows fathoms
/** a distance as a rounded number of fathoms: 2 digits count, so that it does not flicker */
export function roundFar(units) {
  const fathoms = units / FATHOM;
  const step = 10 ** max(0, Math.floor(Math.log10(max(1, fathoms))) - 1);
  return round(fathoms / step) * step;
}

export function createHud() {
  fillTexts();
  const hud = at('hud');
  const live = at('live');
  const wave = createWave(at('wave'));
  const announce = createLabel(live);
  let time = 0;

  /* ---- worlds counted at the top left ---- */
  const tally = at('tally');
  const [tallyNumber, tallyUnit] = tally.firstElementChild.children;
  const setTally = createLabel(tallyNumber);
  const mainStars = at('mainStars');
  let tallied = null; // the voyage that is counted
  let tallyWait = 0;
  function updateTally(dt) {
    const { voyage } = here;
    if (!voyage) return;
    const story = voyage.id === 'solar' ? [] : (voyage.main ?? []);
    if (voyage !== tallied) {
      tallied = voyage;
      tallyWait = 0;
      tallyUnit.textContent = (texts.voyages[voyage.id] ?? texts.voyages.cetus).count;
      mainStars.replaceChildren(...story.map(() => document.createElement('i')));
    }
    if ((tallyWait -= dt) > 0) return;
    tallyWait = 0.4;
    const { done, total } = countWorlds(voyage);
    if (setTally(texts.logbook.found(done, total)) && done) restart(tally, 'new');
    story.forEach((id, i) => mainStars.children[i].classList.toggle('on', state.awake.has(id)));
  }

  /* ---- classes that start an animation again ---- */
  function restart(element, name) {
    element.classList.remove(name);
    void element.offsetWidth;
    element.classList.add(name);
  }

  /* ---- the song and the mouth ---- */
  const mouth = at('mouth');
  const setNote = createLabel(at('songNote'));
  const setValue = createLabel(at('songValue'));
  const meter = at('songMeter');
  let shownSong = 0;
  let singing = 0;
  let flow = 0;
  let noteWait = 0;
  function describe(view, feeding) {
    const { hud: words } = texts;
    if (view.singing) return view.hearing ? words.waking(view.hearing.name, round(view.hearing.wake * 100)) : words.singing;
    if (view.mouth !== 'closed') return words.mouth[feeding][view.mouth];
    const world = view.hearing ?? view.target;
    if (view.songNeeded && view.song >= view.songNeeded && world) return words.enough(world.name);
    if (view.song >= 99.5) return words.full;
    return view.song < 1 ? words.empty : '';
  }
  function updateSong(dt, view) {
    const { feeding } = SPECIES[state.species];
    const swallows = view.mouth === 'straining' || (feeding === 'filter' && view.mouth === 'open');
    shownSong = abs(view.song - shownSong) < 0.05 ? view.song : damp(shownSong, view.song, 9, dt);
    singing = damp(singing, view.singing ? 1 : 0, 9, dt);
    flow = damp(flow, swallows && view.song < 99.9 ? 1 : 0, 7, dt);
    wave.draw(shownSong / 100, { needed: view.songNeeded ? view.songNeeded / 100 : null, singing, flow, time });
    if (mouth.dataset.state !== view.mouth) mouth.dataset.state = view.mouth;
    const head = HEADS[state.species] ?? 'fish';
    if (mouth.dataset.head !== head) mouth.dataset.head = head;
    // the words change calmly, even when the mouth is quick
    if ((noteWait -= dt) <= 0 && setNote(describe(view, feeding))) noteWait = 0.7;
    if (setValue(texts.hud.percent(round(view.song)))) meter.setAttribute('aria-valuenow', round(view.song));
  }

  /* ---- where to go ---- */
  const target = at('target');
  const arrow = target.querySelector('.arrow');
  const targetName = createLabel(target.querySelector('b'));
  const targetFar = createLabel(target.querySelector('span'));
  const goal = { name: '', distance: 0, closing: 0, wait: 0 };
  function updateTarget(dt, view) {
    const t = view.target;
    if (target.hidden !== !t) target.hidden = !t;
    if (!t) return void (goal.name = '');
    if (goal.name !== t.name) Object.assign(goal, { name: t.name, distance: t.distance, closing: 0, wait: 0 });
    targetName(t.name);
    setClass(target, 'picked', t.picked);
    if (dt > 0) goal.closing = damp(goal.closing, (goal.distance - t.distance) / dt, 1.5, dt);
    goal.distance = t.distance;
    if ((goal.wait -= dt) <= 0) {
      goal.wait = 0.25;
      const seconds = t.distance / max(goal.closing, 1);
      const far = texts.hud.fathoms(roundFar(t.distance));
      targetFar(goal.closing > 20 && seconds > 3 && seconds < 100 ? `${far}, ${texts.hud.soon(round(seconds))}` : far);
    }
    // inside the picture it stands under the world, outside it slides along the edge with an arrow
    const W = innerWidth;
    const H = innerHeight;
    const touch = document.body.dataset.device === 'touch';
    const edge = { left: 34, right: W - 34, top: H < 500 ? 70 : 96, bottom: H - (H < 500 ? 84 : touch && W < 760 ? 290 : 128) };
    let x = (t.x * 0.5 + 0.5) * W;
    let y = (0.5 - t.y * 0.5) * H;
    const inside = !t.behind && x > edge.left + 26 && x < edge.right - 26 && y > edge.top && y < edge.bottom - 40;
    target.classList.toggle('edge', !inside);
    let side = '';
    if (!inside) {
      const cx = W / 2;
      const cy = (edge.top + edge.bottom) / 2;
      // behind you x and y only tell the direction to turn to
      const dx = (t.behind ? t.x : x - cx) || 0.001;
      const dy = (t.behind ? -t.y : y - cy) || 0.001;
      const k = min((dx > 0 ? edge.right - cx : cx - edge.left) / abs(dx), (dy > 0 ? edge.bottom - cy : cy - edge.top) / abs(dy));
      x = cx + dx * k;
      y = cy + dy * k;
      side = x < edge.left + 2 ? 'left' : x > edge.right - 2 ? 'right' : dy < 0 ? 'top' : 'bottom';
      if (side === 'top' || side === 'bottom') x = clamp(x, edge.left + 80, edge.right - 80);
      arrow.style.transform = `rotate(${atan2(dy, dx)}rad)`;
    }
    if (target.dataset.side !== side) target.dataset.side = side;
    target.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }

  /* ---- who is listening ---- */
  const talk = at('talk');
  const talkName = createLabel(talk.querySelector('b'));
  const dots = [...talk.querySelectorAll('.trust i')];
  function updateTalk(view) {
    const t = view.talk;
    if (talk.hidden !== !t) talk.hidden = !t;
    if (!t) return;
    talkName(t.name);
    dots.forEach((dot, i) => dot.classList.toggle('on', t.trust * 3 > i + 0.5));
    const x = clamp((t.x * 0.5 + 0.5) * innerWidth, 90, innerWidth - 90);
    const y = clamp((0.5 - t.y * 0.5) * innerHeight, 120, innerHeight - 120);
    talk.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }

  /* ---- who swims with you ---- */
  const company = at('company');
  let companyShown = '';
  function updateCompany(view) {
    const groups = new Map();
    for (const animal of view.companions ?? []) {
      const key = animal.name + animal.species;
      groups.set(key, { ...animal, count: (groups.get(key)?.count ?? 0) + 1 });
    }
    const lines = [...groups.values()].map(({ species, name, count }) => ({
      species,
      count: count > 1 ? count : '',
      name: count > 1 ? (texts.species[species]?.plural ?? name) : name,
    }));
    const mark = JSON.stringify(lines);
    if (mark === companyShown) return;
    companyShown = mark;
    company.hidden = !lines.length;
    company.querySelector('ul').innerHTML = lines
      .slice(0, 4)
      .map(({ species, count }) => `<li><svg aria-hidden="true"><use href="#shape-${species}"/></svg>${count} <span></span></li>`)
      .join('');
    company.querySelectorAll('span').forEach((e, i) => (e.textContent = lines[i].name));
  }

  /* ---- names of places ---- */
  const arrival = at('arrival');
  let arrivalLeft = 0;
  function arrive(title, line = '') {
    arrival.children[0].textContent = title;
    arrival.children[1].textContent = line;
    arrival.classList.remove('away');
    restart(arrival, 'show');
    arrivalLeft = ARRIVAL_SHOWS;
    announce(line ? `${title}. ${line}` : title);
  }

  /* ---- news, one line after the other ---- */
  const news = at('news');
  const waiting = [];
  let newsLeft = 0;
  let newsAge = 0;
  function say(text, seconds = 4) {
    if (waiting.some((n) => n.text === text) || (newsLeft > 0 && news.textContent === text)) return;
    waiting.push({ text, seconds });
    if (waiting.length > 3) waiting.shift();
  }
  function updateNews(dt) {
    newsLeft -= dt;
    newsAge += dt;
    if (waiting.length && (newsLeft <= 0 || newsAge > NEWS_MINIMUM)) {
      const next = waiting.shift();
      writeWithKeys(news, next.text);
      news.classList.remove('away');
      newsLeft = next.seconds;
      newsAge = 0;
      announce(news.textContent);
    } else if (newsLeft <= 0) news.classList.add('away');
  }

  /* ---- lessons, one at a time, and each only until it is learned ---- */
  const lesson = at('lesson');
  const known = new Set(store.get('lessons') ?? []);
  const queue = [];
  const resting = {}; // id -> when it may come again
  const current = { id: null, left: 0, done: false, device: '' };
  function writeLesson() {
    const lines = texts.lessons[current.id];
    current.device = document.body.dataset.device;
    writeWithKeys(lesson, lines.any ?? lines[current.device] ?? lines.keys);
  }
  /** may be called again and again while the moment lasts */
  function teach(id) {
    if (known.has(id) || queue.includes(id) || current.id === id || time < (resting[id] ?? 0) || !texts.lessons[id]) return;
    queue.push(id);
  }
  function learned(id) {
    if (!known.has(id)) {
      known.add(id);
      store.set('lessons', [...known]);
    }
    const i = queue.indexOf(id);
    if (i >= 0) queue.splice(i, 1);
    if (current.id === id && !current.done) {
      current.done = true;
      current.left = 0.9;
      lesson.classList.add('done');
    }
  }
  function forgetLessons() {
    known.clear();
    store.remove('lessons');
  }
  function updateLessons(dt) {
    if (current.id) {
      if (current.device !== document.body.dataset.device && !current.done) writeLesson();
      if ((current.left -= dt) > 0 && !state.alone) return;
      if (!current.done) resting[current.id] = time + LESSON_RESTS;
      current.id = null;
      lesson.classList.add('away');
      current.left = 0.5; // a short pause before the next one
      return;
    }
    if ((current.left -= dt) > 0 || state.auto || arrivalLeft > 0 || !queue.length) return;
    current.id = queue.shift();
    current.left = LESSON_SHOWS;
    current.done = false;
    lesson.classList.remove('done');
    writeLesson();
    lesson.classList.remove('away');
    announce(lesson.textContent);
  }

  /* ---- short lights at the edge of the picture ---- */
  const flashLight = at('flash');
  function flash(kind) {
    if (kind === 'krill') return restart(mouth, 'gulp');
    if (kind === 'friend') restart(talk, 'glad');
    flashLight.className = '';
    restart(flashLight, kind);
  }

  /* ---- the autopilot steps back like a film ---- */
  const badge = at('badge');
  const [badgeName, badgeHint] = [...badge.children].map(createLabel);
  const autoButton = hud.querySelector('[data-tap="auto"]');
  const soundButton = at('soundButton');
  let stirred = 0;
  let told = 0; // seconds the badge still shows by itself
  addEventListener('pointermove', (e) => e.isTrusted && (stirred = 3));
  addEventListener('keydown', () => (stirred = 3));
  const setPressed = (element, on) => element.getAttribute('aria-pressed') !== String(on) && element.setAttribute('aria-pressed', on);
  function updateMode(dt) {
    stirred -= dt;
    setClass(hud, 'film', state.alone);
    setClass(hud, 'stirred', stirred > 0);
    if (badge.hidden === state.auto) {
      badge.hidden = !state.auto;
      told = 8;
    }
    badgeName(state.helm ? texts.hud.helm : texts.hud.badge);
    badgeHint(state.helm ? texts.hud.helmHint : texts.hud.badgeHint);
    told = state.helm ? 4 : told - dt;
    setClass(badge, 'told', told <= 0);
    setPressed(autoButton, state.auto);
    setPressed(soundButton, prefs.sound);
    setClass(document.body, 'calm', prefs.calm);
    const view = at('view');
    setClass(view, 'playing', state.mode === 'play' && (!state.alone || stirred <= 0));
  }

  return {
    arrive,
    say,
    teach,
    learned,
    forgetLessons,
    flash,
    show: (on) => setClass(hud, 'away', !on),
    update(dt, view) {
      time += dt;
      here.position = view.position ?? null;
      here.forward = view.forward ?? null;
      updateMode(dt);
      updateTally(dt);
      updateSong(dt, view);
      updateTarget(dt, view);
      updateTalk(view);
      updateCompany(view);
      updateNews(dt);
      updateLessons(dt);
      if (arrivalLeft > 0 && (arrivalLeft -= dt) <= 0) arrival.classList.add('away');
      setClass(hud, 'naming', arrivalLeft > 0);
    },
  };
}
