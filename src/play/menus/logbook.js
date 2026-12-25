// The logbook: a list of worlds, animals and phenomena on one side, the open entry on the other.
import { SPECIES, SPECIES_IDS } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { at, make, shape } from '../page/elements.js';
import { here, isSleeper } from '../page/voyage.js';
import { isFriend, logbook, state } from '../state.js';
import { trustDots } from './animals.js';
import { drawChart } from './chart.js';
import { lookFor, whereItLives } from './places.js';

const TABS = ['worlds', 'animals', 'phenomena'];

/** what an entry shows of a world or a phenomenon */
const take = ({ id, name, position, radius, facts, gloss, line, todo }) => ({
  id,
  name,
  position,
  radius,
  facts: facts ?? [],
  line: gloss ?? line ?? todo ?? '',
});
/** is it on the way of anybody, or their only home? */
const isHome = (id) => Object.values(here.voyage?.homes ?? {}).some((home) => [home].flat().includes(id));
function describeWorld(body) {
  const words = texts.logbook;
  const isAwake = state.awake.has(body.id);
  const isKnown = isAwake || state.visited.has(body.id) || body.id in logbook.worlds;
  const sleeps = isSleeper(body, here.voyage);
  const status = !isKnown ? '' : !sleeps ? words.seen : isAwake ? words.awake : words.asleep;
  const waits = isKnown && sleeps && !isAwake && isHome(body.id);
  return { ...take(body), known: isKnown, bright: isKnown && (!sleeps || isAwake), status, waits };
}
function describePhenomenon(thing) {
  const isKnown = thing.id in logbook.phenomena;
  return { ...take(thing), known: isKnown, bright: isKnown, status: isKnown ? texts.logbook.seen : '' };
}
function describeAnimal(species) {
  const friend = isFriend(species);
  const isKnown = friend || species in logbook.animals;
  const status = friend ? texts.logbook.friend : isKnown ? texts.logbook.met : '';
  const { facts } = texts.species[species];
  return { id: species, species, name: SPECIES[species].name, line: '', facts, known: isKnown, bright: friend, status };
}
const ENTRIES = {
  worlds: () => (here.voyage?.bodies ?? []).map(describeWorld),
  phenomena: () => here.phenomena.map(describePhenomenon),
  animals: () => SPECIES_IDS.map(describeAnimal),
};

/** setCourse(id) offers "Swim there", and resume() goes back to the water. Without setCourse there is no such button */
export function createLogbook({ screens, setCourse, resume }) {
  const words = texts.logbook;
  const reading = { tab: 'worlds', id: null };
  const buttons = () => [...at('entries').querySelectorAll('button')];

  function openTab(tab) {
    Object.assign(reading, { tab, id: null });
    at('book').classList.remove('reading');
    draw();
    at('logbookTabs').children[TABS.indexOf(tab)].focus({ preventScroll: true });
  }
  function openEntry(id) {
    const index = buttons().indexOf(document.activeElement);
    reading.id = id;
    at('book').classList.add('reading');
    drawEntries();
    if (at('entries').offsetParent) buttons()[index]?.focus({ preventScroll: true });
    else {
      at('logbook').scrollTop = 0;
      at('entry').focus({ preventScroll: true });
    }
  }
  function closeEntry() {
    at('book').classList.remove('reading');
    buttons()
      .find((b) => b.getAttribute('aria-current'))
      ?.focus();
  }
  function swimTo(id) {
    setCourse(id);
    if (state.mode === 'title') screens.show('title');
    else resume();
  }

  const makeTab = (tab) => {
    const entries = ENTRIES[tab]();
    const isChosen = tab === reading.tab;
    return make(
      'button',
      { role: 'tab', 'aria-selected': isChosen, 'data-first': isChosen, disabled: !entries.length, onclick: () => openTab(tab) },
      words[tab],
      make('span', {}, words.found(entries.filter((e) => e.known).length, entries.length)),
    );
  };
  const makeLine = (entry) =>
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
        make('small', {}, entry.known ? entry.status : words.unknown),
      ),
    );
  /** what is known, and for the rest where to look */
  function describe(entry) {
    const { species, known } = entry;
    const line = (text) => make('p', { class: 'line' }, text);
    return [
      species && shape(species, { class: known ? 'shape' : 'shape unknown' }),
      make('h3', {}, known ? entry.name : '?'),
      known && entry.line && line(entry.line),
      entry.waits && line(words.awaken),
      species ? line(whereItLives(species)) : !known && line(lookFor(entry.position)),
      species && known && line(texts.eats(Object.keys(SPECIES[species].eats))),
      species && !isFriend(species) && trustDots(species),
      known && make('ul', {}, ...entry.facts.map((fact) => make('li', {}, fact))),
      entry.position && setCourse && make('button', { class: 'plate', onclick: () => swimTo(entry.id) }, make('span', {}, words.course)),
    ];
  }
  const chart = (open) =>
    drawChart({
      width: at('entry').clientWidth || at('book').clientWidth,
      worlds: ENTRIES.worlds(),
      phenomena: ENTRIES.phenomena(),
      open,
    });
  function drawEntries() {
    const entries = ENTRIES[reading.tab]();
    const open = entries.find((e) => e.id === reading.id);
    at('entries').replaceChildren(...entries.map(makeLine));
    const parts = [
      make('button', { class: 'back to-list', onclick: closeEntry }, words.list),
      reading.tab !== 'animals' && here.voyage && chart(open),
      ...(open ? describe(open) : [make('p', { class: 'line' }, words.pick)]),
    ];
    at('entry').replaceChildren(...parts.filter(Boolean));
  }
  function draw() {
    if (!here.voyage) reading.tab = 'animals';
    at('logbookTabs').replaceChildren(...TABS.map(makeTab));
    drawEntries();
  }
  return {
    draw,
    /** one step back: on a phone an open entry covers the list. Returns whether there was such a step */
    goBack() {
      const isCovered = at('book').classList.contains('reading') && !at('entries').offsetParent;
      if (isCovered) closeEntry();
      return isCovered;
    },
    /** another voyage: no entry is open any more, so on a phone the list is there again */
    closeAll() {
      reading.id = null;
      at('book').classList.remove('reading');
    },
  };
}
