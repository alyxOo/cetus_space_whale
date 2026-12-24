// All the screens around the game: title, voyages, animals, logbook, settings, pause, finale and the bad news.
// One screen is open at a time, `trail` remembers the way back. Works with mouse, touch, keyboard and gamepad.
import { atan2, ceil, clamp, hypot, max, min, PI, round, sin } from '../core/math.js';
import { createRandom } from '../core/random.js';
import { prefs, store } from '../core/store.js';
import { LINKS, STARS } from '../data/constellation.js';
import { SPECIES, SPECIES_IDS } from '../data/species.js';
import { texts } from '../data/texts.js';
import { countWorlds, createWave, fillTexts, here, isSleeper, roundFar, writeWithKeys } from './hud.js';
import { createSaveFile } from './savefile.js';
import { friends, isFriend, lastVoyage, logbook, slotOf, state, trust } from './state.js';

const SCREENS = ['loading', 'title', 'voyages', 'animals', 'logbook', 'settings', 'credits', 'pause', 'finale', 'lost', 'question'];
const VOYAGE_IDS = ['cetus', 'solar', 'endless'];
const LARGEST_SKY = 999999;
const DROP_SCREENS = ['title', 'settings', 'pause']; // where a save file may be dropped onto the page
const ANSWERS_NEEDED = 3; // as in play/state.js
const FACT_SECONDS = 5;

const at = (id) => document.getElementById(id);
/** builds an element: make('button', { class: 'plate' }, child, 'text', ...) */
function make(tag, attributes = {}, ...children) {
  const e = /^(svg|circle|line|path|use|g)$/.test(tag)
    ? document.createElementNS('http://www.w3.org/2000/svg', tag)
    : document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined) continue;
    if (name === 'onclick') e.onclick = value;
    else if (name.startsWith('aria-') || name === 'data-chosen') e.setAttribute(name, value);
    else if (value !== false) e.setAttribute(name, value === true ? '' : value);
  }
  e.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return e;
}
const shape = (species, attributes) => make('svg', { 'aria-hidden': 'true', ...attributes }, make('use', { href: '#shape-' + species }));
const trustDots = (species) => {
  const n = round(trust(species) * ANSWERS_NEEDED);
  const label = texts.animals.trust(n, ANSWERS_NEEDED);
  return make(
    'span',
    { class: 'trust', role: 'img', 'aria-label': label },
    ...[1, 2, 3].map((i) => make('i', { class: i <= n ? 'on' : null })),
  );
};

/* ================= small pictures of the three skies ================= */
const PICTURE = { width: 320, height: 200 };
/** puts points of any size into the picture, with room at the edges */
function fit(points, { width, height } = PICTURE, edge = 26) {
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  const [left, right, top, bottom] = [min(...xs), max(...xs), min(...zs), max(...zs)];
  const k = min((width - edge * 2) / max(right - left, 1), (height - edge * 2) / max(bottom - top, 1));
  return (p) => [width / 2 + (p.x - (left + right) / 2) * k, height / 2 + (p.z - (top + bottom) / 2) * k];
}
const line = ([x1, y1], [x2, y2]) => make('line', { x1, y1, x2, y2 });
const star = ([cx, cy], r, name = 'star') => make('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r, class: name });
function drawDust(svg, random, count) {
  for (let i = 0; i < count; i++) {
    const dot = star([random.span(0, PICTURE.width), random.span(0, PICTURE.height)], random.span(0.4, 1.1).toFixed(2), 'dust');
    dot.setAttribute('fill', `rgba(246,240,255,${random.span(0.25, 0.8).toFixed(2)})`);
    svg.append(dot);
  }
}
const SKIES = {
  /** the real constellation */
  cetus(svg) {
    const place = fit(Object.values(STARS).map((s) => s.at));
    for (const [a, b] of LINKS) svg.append(line(place(STARS[a].at), place(STARS[b].at)));
    for (const s of Object.values(STARS)) svg.append(star(place(s.at), s.main ? 5 : 2.8));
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
function drawSky(svg, voyage, seed) {
  svg.setAttribute('viewBox', `0 0 ${PICTURE.width} ${PICTURE.height}`);
  svg.replaceChildren();
  drawDust(svg, createRandom(seed * 7 + VOYAGE_IDS.indexOf(voyage)), 46);
  SKIES[voyage](svg, seed);
}

/**
 * handlers: start({ voyage, seed, species, auto, fresh }), resume(), restart(), leave(), change(key, value), swimAs(species), fullscreen(), setAuto(on),
 * restored() wakes the worlds that a loaded save file has brought, and two that may be missing: setCourse(id) offers "Swim there" in the logbook,
 * voyages ({ cetus, solar } from data/voyages.js) lets the menu say '7 of 27 worlds' for voyages that are not loaded.
 */
export function createMenus(handlers) {
  fillTexts();
  const canvas = at('view');
  const hud = at('hud');
  const trail = [];
  const choice = readChoice();
  let open = null;
  const saving = createSaveFile({
    show() {
      refresh();
      if (saving.news) at('live').textContent = saving.news; // for screen readers
    },
    restored,
    change: (key, value) => handlers.change(key, value),
  });

  /** what the title offers: the last voyage, or a first one */
  function readChoice() {
    const last = lastVoyage() ?? {};
    return {
      voyage: VOYAGE_IDS.includes(last.voyage) ? last.voyage : 'cetus',
      seed: last.voyage === 'endless' && last.seed ? last.seed : 1000 + Math.floor(Math.random() * 98999),
      species: SPECIES[last.species] && isFriend(last.species) ? last.species : 'humpback',
    };
  }
  /** what is saved of a voyage, see saveVoyage() in play/state.js */
  const savedVoyage = (id, seed) => store.get(slotOf(id, seed));
  const voyageName = (id, seed) => (id === 'endless' ? texts.voyages.endless.named(seed) : texts.voyages[id].name);
  /** '7 of 27 worlds awake', or nothing if it has not begun */
  function howFar(id, seed) {
    const saved = savedVoyage(id, seed);
    const bodies =
      handlers.voyages?.[id]?.bodies ?? (here.voyage?.id === id && (id !== 'endless' || state.seed === seed) ? here.voyage.bodies : null);
    if (!saved) return '';
    if (bodies) {
      const { done, total } = countWorlds({ id, bodies }, { awake: new Set(saved.awake), visited: new Set(saved.visited) });
      return texts.voyages[id].done(done, total);
    }
    return `${(id === 'solar' ? saved.visited : saved.awake)?.length ?? 0} ${texts.voyages[id].count}`;
  }

  /* ================= opening, closing, going back ================= */
  const SUB_SCREENS = new Set(['voyages', 'animals', 'logbook', 'settings', 'credits', 'question']);
  const prepare = {
    title: drawTitle,
    voyages: drawVoyages,
    animals: drawAnimals,
    logbook: () => drawLogbook(),
    settings: drawSettings,
    credits: () => {},
    pause: drawPause,
    finale: drawFinale,
    lost: () => (at('lostText').textContent = whyLost()),
  };
  function whyLost() {
    const picture = canvas.getContext('webgl2');
    return !picture ? texts.lost.webgl : picture.isContextLost() ? texts.lost.context : texts.lost.other;
  }
  function show(name, options = {}) {
    document.body.dataset.started = 'yes'; // from here on the emergency exit in index.html is not needed
    if (name === 'title') here.position = null;
    const isFirst = name === 'title' && open === 'loading';
    saving.hush();
    if (SUB_SCREENS.has(name)) {
      if (open && open !== name && !options.back) trail.push(open);
    } else trail.length = 0;
    prepare[name]?.(options);
    for (const id of SCREENS) at(id).hidden = id !== name;
    if (name !== 'loading' && name !== 'lost') canvas.classList.add('ready');
    open = name;
    hud.inert = true;
    const screen = at(name);
    screen.scrollTop = 0;
    (screen.querySelector('[data-first]:not(:disabled)') ?? screen.querySelector('button'))?.focus({ preventScroll: true });
    if (isFirst) saving.begin();
    else if (!options.back && ['pause', 'title', 'finale'].includes(name)) saving.moment();
  }
  function hide() {
    for (const id of SCREENS) at(id).hidden = true;
    open = null;
    trail.length = 0;
    hud.inert = false;
    canvas.classList.add('ready');
    canvas.focus({ preventScroll: true });
  }
  function goBack() {
    if (open === 'question') return answer();
    if (trail.length) return show(trail.pop(), { back: true });
    if (open === 'pause' || open === 'finale') resume();
  }
  /** every button that sets you swimming ends here or in resume() */
  function go(wish) {
    handlers.start(wish);
    saving.started();
  }
  function resume() {
    handlers.resume();
    saving.started();
  }
  /** a save file was loaded. What is on the screen follows at once, and so does the world behind it */
  function restored() {
    if (!['play', 'paused', 'finale'].includes(state.mode)) {
      Object.assign(choice, readChoice());
      const isLoaded = slotOf(choice.voyage, choice.seed) === slotOf(state.voyage, state.seed);
      if (isLoaded && choice.species !== state.species) handlers.swimAs(choice.species); // the animal behind the title
    }
    handlers.restored();
    prepare[open]?.();
  }

  let replies = {};
  /** yes and no: what happens then. words: for the two buttons */
  function ask(question, { yes, no }, words = texts.common) {
    replies = { yes, no };
    at('questionText').textContent = question;
    for (const button of document.querySelectorAll('[data-answer]')) button.firstElementChild.textContent = words[button.dataset.answer];
    show('question');
  }
  /** name: yes, no or nothing, if the question was only closed */
  function answer(name) {
    const action = replies[name];
    show(trail.pop() ?? 'title', { back: true });
    action?.();
  }
  for (const button of document.querySelectorAll('[data-answer]')) button.onclick = () => answer(button.dataset.answer);
  for (const button of document.querySelectorAll('[data-back]')) button.onclick = goBack;
  for (const button of document.querySelectorAll('[data-show]')) button.onclick = () => show(button.dataset.show);
  const actions = {
    resume,
    restart: () => ask(texts.pause.restartQuestion, { yes: () => handlers.restart() }),
    leave: () => handlers.leave(),
    reload: () => location.reload(),
  };
  for (const button of document.querySelectorAll('[data-do]')) button.onclick = () => actions[button.dataset.do]();

  /* ================= title ================= */
  const start = (auto, fresh = false) => go({ ...choice, auto, fresh });
  at('start').onclick = () => start(false);
  at('watch').onclick = () => start(true);
  at('watch').title = texts.title.autoHint;
  at('pickVoyage').onclick = () => show('voyages');
  at('pickAnimal').onclick = () => show('animals');
  at('titleSound').onclick = () => {
    handlers.change('sound', !prefs.sound);
    refresh();
  };
  function drawTitle() {
    const { voyage, seed, species } = choice;
    const saved = savedVoyage(voyage, seed);
    const begun = saved && !saved.finished && (saved.awake?.length || saved.visited?.length || saved.seconds > 20);
    at('start').firstElementChild.textContent = begun ? texts.title.keep : texts.title.start;
    at('titleLine').textContent = saving.news || (begun ? howFar(voyage, seed) : texts.voyages[voyage].line);
    at('titleLine').classList.toggle('news', !!saving.news);
    at('pickVoyage').querySelector('b').textContent = voyageName(voyage, seed);
    drawSky(at('pickVoyage').querySelector('.emblem'), voyage, seed);
    at('pickAnimal').querySelector('b').textContent = SPECIES[species].name;
    at('pickAnimal')
      .querySelector('use')
      .setAttribute('href', '#shape-' + species);
    drawSoundButton();
  }
  function drawSoundButton() {
    at('titleSound').textContent = prefs.sound ? texts.title.soundOn : texts.title.soundOff;
    at('titleSound').setAttribute('aria-pressed', prefs.sound);
  }

  /* ================= voyages ================= */
  function pickVoyage(id) {
    choice.voyage = id;
    goBack();
  }
  function drawVoyages() {
    const words = texts.voyages;
    at('voyageList').replaceChildren(
      ...VOYAGE_IDS.map((id) => {
        const sky = make('svg', { class: 'sky', 'aria-hidden': 'true' });
        const done = make('p', { class: 'done' });
        const again = make(
          'button',
          { class: 'plain', onclick: () => ask(words.freshQuestion, { yes: () => ((choice.voyage = id), start(false, true)) }) },
          words.fresh,
        );
        const redraw = () => {
          drawSky(sky, id, choice.seed);
          done.textContent = howFar(id, choice.seed);
          done.hidden = !done.textContent;
          again.hidden = !savedVoyage(id, choice.seed);
        };
        redraw();
        const chosen = choice.voyage === id;
        return make(
          'article',
          { class: 'voyage', 'data-chosen': chosen },
          sky,
          make('h3', {}, words[id].name),
          make('p', {}, words[id].line),
          id === 'endless' && numberField(redraw),
          done,
          make(
            'div',
            { class: 'row' },
            make(
              'button',
              { class: 'plate', onclick: () => pickVoyage(id), 'data-first': chosen },
              make('span', {}, chosen ? words.chosen : words.choose),
            ),
            again,
          ),
        );
      }),
    );
  }
  /** the number of the endless sky, to type in or to roll anew */
  function numberField(redraw) {
    const input = make('input', {
      id: 'skyNumber',
      type: 'text',
      inputmode: 'numeric',
      maxlength: 6,
      autocomplete: 'off',
      value: choice.seed,
    });
    input.oninput = () => {
      input.value = input.value.replace(/\D/g, '');
      const seed = Number(input.value);
      if (seed > 0) redraw((choice.seed = min(seed, LARGEST_SKY)));
    };
    input.onblur = () => (input.value = choice.seed);
    input.onkeydown = (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault(); // or the same key would press the start button of the title
      pickVoyage('endless');
    };
    const another = () => {
      input.value = choice.seed = 1000 + Math.floor(Math.random() * 98999);
      redraw();
    };
    return make(
      'div',
      { class: 'number' },
      make('label', { for: 'skyNumber' }, texts.voyages.endless.number),
      input,
      make('button', { class: 'plain', onclick: another }, texts.voyages.endless.another),
    );
  }

  /* ================= animals ================= */
  const playing = () => trail.includes('pause');
  function pickAnimal(species) {
    choice.species = species;
    handlers.swimAs(species);
    goBack();
  }
  function drawAnimals() {
    const words = texts.animals;
    const you = playing() ? state.species : choice.species;
    at('animalList').replaceChildren(
      ...SPECIES_IDS.map((species) => {
        const friend = isFriend(species);
        const met = friend || species in logbook.animals;
        const answers = logbook.animals[species] ?? 0;
        const isYou = species === you;
        const how = SPECIES[species].voice === 'none' ? words.silent : words.befriend;
        return make(
          friend ? 'button' : 'div',
          {
            class: `beast ${met ? 'met' : ''} ${friend ? 'friend' : ''} ${isYou ? 'you' : ''}`,
            onclick: friend ? () => pickAnimal(species) : null,
            'data-first': isYou,
            'aria-current': isYou || null,
          },
          shape(species),
          make('b', {}, met ? SPECIES[species].name : words.unknown),
          friend ? make('span', { class: 'state' }, isYou ? words.you : words.choose) : trustDots(species),
          !friend && make('p', {}, how(answers, ANSWERS_NEEDED)),
        );
      }),
    );
  }

  /* ================= logbook ================= */
  const TABS = ['worlds', 'animals', 'phenomena'];
  const reading = { tab: 'worlds', id: null };
  const isAwake = (body) => state.awake.has(body.id);
  const makeEntries = {
    worlds: () =>
      (here.voyage?.bodies ?? []).map((body) => {
        const known = isAwake(body) || state.visited.has(body.id) || body.id in logbook.worlds;
        const sleeps = isSleeper(body, here.voyage);
        const words = texts.logbook;
        return {
          ...pick(body),
          known,
          bright: known && (!sleeps || isAwake(body)),
          status: !known ? '' : !sleeps ? words.seen : isAwake(body) ? words.awake : words.asleep,
        };
      }),
    phenomena: () =>
      here.phenomena.map((thing) => {
        const known = thing.id in logbook.phenomena;
        return { ...pick(thing), known, bright: known, status: known ? texts.logbook.seen : '' };
      }),
    animals: () =>
      SPECIES_IDS.map((species) => {
        const friend = isFriend(species);
        const known = friend || species in logbook.animals;
        return {
          id: species,
          species,
          name: SPECIES[species].name,
          line: '',
          facts: texts.species[species].facts,
          known,
          bright: friend,
          status: friend ? texts.logbook.friend : known ? texts.logbook.met : '',
        };
      }),
  };
  const pick = ({ id, name, position, radius, facts, gloss, line: words, todo }) => ({
    id,
    name,
    position,
    radius,
    facts: facts ?? [],
    line: gloss ?? words ?? todo ?? '',
  });

  function drawLogbook() {
    if (!here.voyage && reading.tab !== 'animals') reading.tab = 'animals';
    at('logbookTabs').replaceChildren(
      ...TABS.map((tab) => {
        const entries = makeEntries[tab]();
        const chosen = tab === reading.tab;
        const found = texts.logbook.found(entries.filter((e) => e.known).length, entries.length);
        return make(
          'button',
          { role: 'tab', 'aria-selected': chosen, 'data-first': chosen, disabled: !entries.length, onclick: () => openTab(tab) },
          texts.logbook[tab],
          make('span', {}, found),
        );
      }),
    );
    drawEntries();
  }
  function openTab(tab) {
    Object.assign(reading, { tab, id: null });
    at('book').classList.remove('reading');
    drawLogbook();
    at('logbookTabs').children[TABS.indexOf(tab)].focus({ preventScroll: true });
  }
  function drawEntries() {
    const entries = makeEntries[reading.tab]();
    at('entries').replaceChildren(
      ...entries.map((entry) =>
        make(
          'li',
          {},
          make(
            'button',
            {
              class: `${entry.known ? '' : 'unknown'} ${entry.bright ? 'bright' : ''}`,
              'aria-current': entry.id === reading.id || null,
              onclick: () => openEntry(entry.id),
            },
            make('i'),
            make('b', {}, entry.known ? entry.name : '?'),
            make('small', {}, entry.known ? entry.status : texts.logbook.unknown),
          ),
        ),
      ),
    );
    drawEntry(
      entries.find((e) => e.id === reading.id),
      entries,
    );
  }
  function openEntry(id) {
    reading.id = id;
    at('book').classList.add('reading');
    const index = [...at('entries').querySelectorAll('button')].indexOf(document.activeElement);
    drawEntries();
    if (at('entries').offsetParent) at('entries').querySelectorAll('button')[index]?.focus({ preventScroll: true });
    else {
      at('logbook').scrollTop = 0;
      at('entry').focus({ preventScroll: true });
    }
  }
  function closeEntry() {
    at('book').classList.remove('reading');
    [...at('entries').querySelectorAll('button')].find((b) => b.getAttribute('aria-current'))?.focus();
  }
  function drawEntry(entry, entries) {
    const words = texts.logbook;
    const isAnimal = reading.tab === 'animals';
    const hasChart = !isAnimal && here.voyage;
    at('entry').replaceChildren(
      ...[
        make('button', { class: 'back to-list', onclick: closeEntry }, words.list),
        hasChart && drawChart(entry),
        entry && isAnimal && shape(entry.species, { class: entry.known ? 'shape' : 'shape unknown' }),
        !entry && make('p', { class: 'line' }, words.pick),
        entry && make('h3', {}, entry.known ? entry.name : '?'),
        entry?.known && entry.line && make('p', { class: 'line' }, entry.line),
        entry && !entry.known && make('p', { class: 'line' }, isAnimal ? whereItLives(entry.species) : lookFor(entry)),
        entry?.known && isAnimal && make('p', { class: 'line' }, whereItLives(entry.species)),
        entry && isAnimal && !isFriend(entry.species) && trustDots(entry.species),
        entry?.known && make('ul', {}, ...entry.facts.map((fact) => make('li', {}, fact))),
        entry?.position && handlers.setCourse && courseButton(entry.id),
      ].filter(Boolean),
    );
    void entries;
  }
  const courseButton = (id) =>
    make(
      'button',
      {
        class: 'plate',
        onclick: () => {
          handlers.setCourse(id);
          if (state.mode === 'title') show('title');
          else resume();
        },
      },
      make('span', {}, texts.logbook.course),
    );

  /* ---- where things are, in words ---- */
  /** direction and distance of a place from where you are, or null on the title. Up is up, however you roll */
  function bearing(position) {
    const { position: from, forward } = here;
    if (!from || !position) return null;
    const [x, up, z] = [position.x - from.x, position.y - from.y, position.z - from.z];
    const flat = hypot(forward.x, forward.z) || 1;
    const ahead = (x * forward.x + z * forward.z) / flat;
    const right = (z * forward.x - x * forward.z) / flat;
    const { compass } = texts;
    const level = hypot(ahead, right);
    const height = atan2(up, level);
    const far = hypot(level, up);
    if (height > 1) return { where: compass.above, far };
    if (height < -1) return { where: compass.below, far };
    const sectors = ['ahead', 'aheadRight', 'right', 'behindRight', 'behind', 'behindLeft', 'left', 'aheadLeft'];
    const where = compass[sectors[(round(atan2(right, ahead) / (PI / 4)) + 8) % 8]];
    return { where: where + (height > 0.35 ? compass.andAbove : height < -0.35 ? compass.andBelow : ''), far };
  }
  function lookFor(entry) {
    const found = bearing(entry.position);
    return found ? texts.logbook.look(found.where, roundFar(found.far)) : texts.logbook.lookLater;
  }
  function whereItLives(species) {
    const { home: lives } = texts.species[species];
    if (typeof lives === 'string') return lives; // a nomad
    const home = here.voyage?.homes?.[species];
    const body = here.voyage?.bodies.find((b) => b.id === home) ?? here.phenomena.find((p) => p.id === home);
    const roams = SPECIES[species].voice === 'none' ? texts.logbook.roamsSilent : texts.logbook.roams;
    if (!body) return roams;
    if (body.id in logbook.worlds || body.id in logbook.phenomena || state.awake.has(body.id) || state.visited.has(body.id))
      return lives(body.name);
    const found = bearing(body.position);
    return found ? texts.logbook.livesUnknown(found.where) : roams;
  }

  /** the voyage from above: worlds, phenomena, you, and the entry that is open */
  function drawChart(entry) {
    // drawn in real pixels, so that the marks stay as large on a phone as on a desk
    const width = max(300, at('entry').clientWidth || at('book').clientWidth);
    const size = { width, height: clamp(min(width * 0.48, innerHeight * 0.42), 170, 330) };
    const isPlaced = (e) => e.position;
    const worlds = makeEntries.worlds().filter(isPlaced);
    const things = makeEntries.phenomena().filter(isPlaced);
    const place = fit([...worlds, ...things].map((e) => e.position).concat(here.position ?? []), size, 24);
    const svg = make('svg', {
      class: 'chart',
      viewBox: `0 0 ${size.width} ${size.height}`,
      role: 'img',
      'aria-label': texts.logbook.chart,
    });
    if (here.voyage.id === 'cetus') for (const [a, b] of LINKS) svg.append(line(place(STARS[a].at), place(STARS[b].at)));
    const large = max(...worlds.map((w) => w.radius ?? 1));
    for (const w of worlds)
      svg.append(
        star(place(w.position), (3.4 + (5 * (w.radius ?? 0)) / large).toFixed(1), w.bright ? 'bright' : w.known ? 'known' : 'unknown'),
      );
    for (const t of things) {
      const [x, y] = place(t.position);
      const diamond = make('path', {
        d: `M${x} ${y - 5}L${x + 5} ${y}L${x} ${y + 5}L${x - 5} ${y}Z`,
        class: t.known ? 'bright' : 'unknown',
      });
      svg.append(diamond);
    }
    if (entry?.position) svg.append(star(place(entry.position), 13, 'picked'));
    if (here.position) {
      const [x, y] = place(here.position);
      const angle = (atan2(here.forward.z, here.forward.x) * 180) / PI;
      svg.append(make('path', { d: 'M11 0-7 7-3 0-7-7Z', class: 'me', transform: `translate(${x} ${y}) rotate(${angle})` }));
    }
    return svg;
  }

  /* ================= settings and controls, on two screens ================= */
  const SETTINGS = ['auto', 'sound', 'sharpness', 'invert', 'calm', 'fullscreen', 'saveFile'];
  const OFFERED = {
    auto: (box) => !!box.closest('#pause'),
    fullscreen: () => document.fullscreenEnabled,
    invert: () => document.body.dataset.device !== 'touch', // a finger points at a place, there is no up and down
  };
  const isOffered = (key, box) => OFFERED[key]?.(box) ?? true;
  const VALUES = { fullscreen: () => !!document.fullscreenElement, auto: () => state.auto, saveFile: () => saving.isOn };
  const valueOf = (key) => VALUES[key]?.() ?? prefs[key];
  function drawSettings() {
    const words = texts.settings;
    for (const box of document.querySelectorAll('.settings')) {
      const focused = document.activeElement?.closest('.settings') === box ? document.activeElement.dataset.id : null;
      box.replaceChildren(
        ...SETTINGS.filter((key) => isOffered(key, box)).map((key) => {
          const now = valueOf(key);
          const options =
            key === 'sharpness'
              ? Object.entries(words.sharpnessNames)
              : [
                  [true, key === 'saveFile' ? texts.save.automatic : texts.common.on],
                  [false, texts.common.off],
                ];
          return make(
            'div',
            { class: 'setting' },
            make('span', {}, words[key]),
            make(
              'div',
              { role: 'radiogroup', 'aria-label': words[key] },
              ...options.map(([value, label]) =>
                make(
                  'button',
                  { role: 'radio', 'aria-checked': value === now, 'data-id': key + value, onclick: () => change(key, value) },
                  label,
                ),
              ),
            ),
            key === 'saveFile' && saveTools(),
          );
        }),
      );
      if (focused) box.querySelector(`[data-id="${focused}"]`)?.focus({ preventScroll: true });
    }
    drawControls();
  }
  function change(key, value) {
    if (key === 'fullscreen') {
      if (value !== !!document.fullscreenElement) handlers.fullscreen();
    } else if (key === 'auto') handlers.setAuto(value);
    else if (key === 'saveFile') turnSaving(value);
    else handlers.change(key, value);
    refresh();
  }

  /* ---- the save file ---- */
  /** brings its row into view, because there it says what happened */
  const seeRow = () => at(open)?.querySelector('.below')?.parentElement.scrollIntoView({ block: 'center' });
  function turnSaving(on) {
    const { question, makeNew, load } = texts.save;
    if (!on || !saving.couldReplace) return void saving.turn(on);
    ask(question, { yes: () => (seeRow(), saving.turn(true)), no: () => (seeRow(), chooser.click()) }, { yes: makeNew, no: load });
  }
  /** what stands below its switch: what happens with it, and the buttons */
  function saveTools() {
    const words = texts.save;
    const { text } = saving;
    const button = (id, label, onclick) => make('button', { class: 'plain', 'data-id': id, onclick }, label);
    return make(
      'div',
      { class: 'below' },
      make('p', {}, saving.note),
      text && textField(text),
      make(
        'div',
        {},
        text && button('saveCopy', words.copy, copyText),
        !saving.isStuck && button('saveNow', words.now, saving.download),
        button('saveLoad', words.load, () => chooser.click()),
      ),
    );
  }
  /** where files do not work, the save goes out and in as text */
  function textField(text) {
    const field = make('textarea', { 'data-id': 'saveText', rows: 3, spellcheck: 'false', 'aria-label': texts.save.text });
    field.value = text;
    field.onfocus = () => field.select();
    field.oninput = () => saving.load(field.value);
    field.oncontextmenu = (e) => e.stopPropagation(); // play/input.js switches this menu off, but it is needed for pasting
    return field;
  }
  async function copyText() {
    const field = at(open).querySelector('.setting textarea');
    const isCopied = await navigator.clipboard?.writeText(field.value).then(
      () => true,
      () => false,
    );
    if (!isCopied) field.focus(); // which marks everything
    saving.say(isCopied || document.execCommand('copy') ? texts.save.copied : texts.save.copyYourself);
  }
  const chooser = at('chooseSave');
  chooser.onchange = () => {
    if (chooser.files[0]) saving.load(chooser.files[0]);
    chooser.value = ''; // or nobody would hear of it when the same file is chosen again
  };
  // a file may also be dropped onto the page. Without this the browser would leave the game to show it
  for (const type of ['dragover', 'drop'])
    addEventListener(type, (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      const isWelcome = DROP_SCREENS.includes(open);
      e.dataTransfer.dropEffect = isWelcome ? 'copy' : 'none';
      if (type === 'drop' && isWelcome && e.dataTransfer.files[0]) saving.load(e.dataTransfer.files[0]).then(seeRow);
    });

  function drawControls() {
    const { device } = document.body.dataset;
    const rows = (texts.controls[device] ?? texts.controls.mouse)(prefs.invert);
    for (const table of document.querySelectorAll('.controls'))
      table.replaceChildren(
        ...rows.map(([what, does]) => {
          const head = make('th', { scope: 'row' });
          writeWithKeys(head, what);
          return make('tr', {}, head, make('td', {}, does));
        }),
      );
  }
  document.addEventListener('fullscreenchange', () => refresh());

  function drawPause() {
    const far = howFarNow();
    at('pauseWhere').textContent = [voyageName(state.voyage, state.seed), far].filter(Boolean).join(', ');
    drawSettings();
  }
  function howFarNow() {
    if (!here.voyage) return '';
    const { done, total } = countWorlds(here.voyage);
    return texts.voyages[here.voyage.id]?.done(done, total) ?? '';
  }

  /* ================= finale, credits ================= */
  function drawFinale() {
    const words = texts.finale;
    const { heading, line: sentence } = words[state.voyage] ?? words.endless;
    at('finaleHeading').textContent = heading;
    at('finaleLine').textContent = sentence;
    const worlds = here.voyage ? countWorlds(here.voyage).done : state.awake.size;
    const stats = [
      [words.time(state.seconds), words.stats.time],
      [round(state.krill).toLocaleString('en-US'), words.stats.krill],
      [worlds, words.stats.worlds],
      [friends().length, words.stats.friends],
    ];
    at('finaleStats').replaceChildren(
      ...stats.map(([value, what]) => make('div', {}, make('dt', {}, what), make('dd', {}, String(value)))),
    );
  }
  at('creditList').replaceChildren(
    ...texts.credits.list.map(([what, who, licence, address]) =>
      make(
        'div',
        {},
        make('dt', {}, what),
        make('dd', {}, who),
        make('dd', {}, make('a', { href: address, target: '_blank', rel: 'noopener' }, licence)),
      ),
    ),
  );

  /* ================= loading ================= */
  const loadingWave = createWave(at('loadingWave'));
  let factShown = -1;
  function progress(share, text = texts.loading.start) {
    loadingWave.draw(clamp(share));
    at('loadingText').textContent = text;
    const { facts } = texts.loading;
    const fact = Math.floor(performance.now() / 1000 / FACT_SECONDS + firstFact) % facts.length;
    if (fact !== factShown) at('loadingFact').textContent = facts[(factShown = fact)];
  }
  const firstFact = ceil(Math.random() * texts.loading.facts.length);

  function refresh() {
    document.body.classList.toggle('calm', prefs.calm);
    drawSoundButton();
    if (open === 'title') drawTitle();
    if (open === 'settings' || open === 'pause') drawSettings();
  }

  /* ================= keys and gamepad ================= */
  const reachable = () =>
    [...at(open).querySelectorAll('button, input, textarea, a[href]')].filter(
      (e) => !e.disabled && e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden',
    );
  /** moves the focus to the nearest thing in a direction */
  function move(dx, dy) {
    const from = document.activeElement?.closest?.('.screen') ? document.activeElement.getBoundingClientRect() : null;
    const list = reachable();
    if (!from) return list[0]?.focus();
    const middle = (box) => [box.left + box.width / 2, box.top + box.height / 2];
    const [fx, fy] = middle(from);
    let best = null;
    let least = Infinity;
    for (const e of list) {
      if (e === document.activeElement) continue;
      const box = e.getBoundingClientRect();
      const [x, y] = middle(box);
      const along = (x - fx) * dx + (y - fy) * dy;
      if (along < 6) continue;
      // things that overlap the way count as straight ahead
      const aside = dx ? max(0, from.top - box.bottom, box.top - from.bottom) : max(0, from.left - box.right, box.left - from.right);
      // sideways it stays in its own line as long as there is something
      const isInLine = min(from.bottom, box.bottom) - max(from.top, box.top) > 8;
      const cost = along + aside * 4 + (dx && !isInLine ? 300 : 0);
      if (cost < least) [best, least] = [e, cost];
    }
    best?.focus();
    best?.scrollIntoView({ block: 'nearest' });
  }
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  addEventListener(
    'keydown',
    (e) => {
      if (!open || open === 'loading' || e.ctrlKey || e.metaKey || e.altKey) return;
      const typing = e.target.matches?.('input, textarea');
      if (e.code === 'Escape' || (e.code === 'KeyP' && open === 'pause' && !typing)) {
        e.preventDefault(); // tells play/input.js that this key is used up
        goBack();
      } else if (ARROWS[e.code] && !(typing && ARROWS[e.code][0])) {
        e.preventDefault();
        move(...ARROWS[e.code]);
      } else if (e.code === 'Tab') {
        const list = reachable();
        const edge = e.shiftKey ? list[0] : list.at(-1);
        if (list.length && (document.activeElement === edge || !at(open).contains(document.activeElement))) {
          e.preventDefault();
          (e.shiftKey ? list.at(-1) : list[0]).focus();
        }
      }
    },
    true,
  );
  // a gamepad has no focus of its own, so it borrows the one of the keyboard
  let padBefore = {};
  let padRepeat = 0;
  function readPad(now) {
    requestAnimationFrame(readPad);
    if (!open || open === 'loading') return void (padBefore = { busy: true });
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
    if (!pad) return;
    const down = (i) => pad.buttons[i]?.pressed ?? false;
    const x = (down(15) || pad.axes[0] > 0.6) - (down(14) || pad.axes[0] < -0.6);
    const y = (down(13) || pad.axes[1] > 0.6) - (down(12) || pad.axes[1] < -0.6);
    const state = { move: x || y, press: down(0), back: down(1) || (down(9) && open !== 'title'), busy: false };
    if (padBefore.busy) return void (padBefore = { ...state, busy: state.press || state.back || state.move });
    if (state.move && (!padBefore.move || now > padRepeat)) {
      move(x, x ? 0 : y);
      padRepeat = now + (padBefore.move ? 160 : 420);
    }
    if (state.press && !padBefore.press) document.activeElement?.click?.();
    else if (state.back && !padBefore.back) goBack();
    padBefore = state;
  }
  addEventListener('gamepadconnected', () => requestAnimationFrame(readPad), { once: true });
  refresh();

  return {
    get open() {
      return open;
    },
    get choice() {
      return { ...choice };
    },
    show,
    hide,
    progress,
    refresh,
    /** the voyage that is loaded, for the logbook and for the count in the corner of the display */
    setVoyage(voyage, phenomena = []) {
      Object.assign(here, { voyage, phenomena });
      reading.id = null;
    },
  };
}
