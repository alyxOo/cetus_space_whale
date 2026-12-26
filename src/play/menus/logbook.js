// The logbook: a list of the story, the worlds, animals and phenomena on one side, the chart and the open entry on the other.
import { SPECIES, SPECIES_IDS } from '../../data/species.js';
import { texts } from '../../data/texts.js';
import { at, make, shape } from '../page/elements.js';
import { farTo, here, isSleeper, roundFar } from '../page/voyage.js';
import { isFriend, logbook, state } from '../state.js';
import { trustDots, whatItDoes } from './animals.js';
import { chapters } from './chapters.js';
import { drawChart } from './chart.js';
import { lookFor, whereItLives } from './places.js';
import { createTabs } from './tabs.js';

const FINDS = ['worlds', 'animals', 'phenomena'];
const TABS = ['story', ...FINDS];

/** what an entry shows of a world or a phenomenon */
const take = ({ id, name, position, radius, facts, gloss, line, todo }) => ({
  id,
  name,
  position,
  radius,
  facts: facts ?? [],
  line: gloss ?? line ?? todo ?? '',
});
/** a blue whale has got an answer from there, and you have not been there yet */
const isHeard = (id, isKnown) => !isKnown && state.heard.has(id);
/** does anybody live there? Nomads only rest at a world on their way, and nobody comes home to that */
const isHome = (id) => Object.values(here.voyage?.homes ?? {}).includes(id);
function describeWorld(body) {
  const words = texts.logbook;
  const isAwake = state.awake.has(body.id);
  const isKnown = isAwake || state.visited.has(body.id) || body.id in logbook.worlds;
  const sleeps = isSleeper(body, here.voyage);
  const status = !isKnown ? '' : !sleeps ? words.seen : isAwake ? words.awake : words.asleep;
  const waits = isKnown && sleeps && !isAwake && isHome(body.id);
  return { ...take(body), known: isKnown, heard: isHeard(body.id, isKnown), bright: isKnown && (!sleeps || isAwake), status, waits };
}
function describePhenomenon(thing) {
  const isKnown = thing.id in logbook.phenomena;
  const status = isKnown ? texts.logbook.seen : '';
  const isBeyond = thing.kind === 'greatSun'; // it stands behind everything else
  const entry = { ...take(thing), known: isKnown, heard: isHeard(thing.id, isKnown), bright: isKnown, status, isBeyond };
  // shooting stars have no place of their own. While none fall, they wait far away from everything, and nobody should be sent there
  return thing.kind === 'meteors' ? { ...entry, position: null, comes: true } : entry;
}
function describeAnimal(species) {
  const friend = isFriend(species);
  const isKnown = friend || species in logbook.animals;
  const status = friend ? texts.logbook.friend : isKnown ? texts.logbook.met : '';
  const { facts } = texts.species[species];
  return { id: species, species, name: SPECIES[species].name, line: '', facts, known: isKnown, bright: friend, status };
}
const ENTRIES = {
  story: chapters,
  worlds: () => (here.voyage?.bodies ?? []).map(describeWorld),
  phenomena: () => here.phenomena.map(describePhenomenon),
  animals: () => SPECIES_IDS.map(describeAnimal),
};
/** how many entries there are in all, and how many of them you know */
export function countFound() {
  const all = FINDS.flatMap((tab) => ENTRIES[tab]());
  return { known: all.filter((entry) => entry.known).length, all: all.length };
}

/** setCourse(id) offers "Swim there", and resume() goes back to the water. Without setCourse there is no such button */
export function createLogbook({ screens, setCourse, resume }) {
  const words = texts.logbook;
  const reading = { tab: 'worlds', id: null };
  const lineOf = (id) => at('entries').querySelector(`[data-id="${id}"]`);
  const tabs = createTabs({
    box: at('logbookTabs'),
    list: () =>
      TABS.map((id) => {
        const entries = ENTRIES[id]();
        const note = words.found(entries.filter((entry) => entry.known).length, entries.length);
        return { id, name: words[id], note, isEmpty: !entries.length };
      }),
    open(id) {
      Object.assign(reading, { tab: id, id: null });
      at('book').classList.remove('reading');
      draw();
      for (const part of ['entries', 'entry']) at(part).scrollTop = 0;
    },
  });

  function openEntry({ id }) {
    reading.id = id;
    at('book').classList.add('reading');
    drawEntries();
    at('entry').scrollTop = 0;
    if (at('entries').offsetParent) lineOf(id)?.focus({ preventScroll: true });
    else at('entry').focus({ preventScroll: true });
  }
  /** a mark on the chart may belong to the other list */
  function openMark(entry) {
    reading.tab = ENTRIES.phenomena().some(({ id }) => id === entry.id) ? 'phenomena' : 'worlds';
    tabs.draw(reading.tab);
    openEntry(entry);
    lineOf(entry.id)?.scrollIntoView({ block: 'nearest' });
  }
  function closeEntry() {
    at('book').classList.remove('reading');
    lineOf(reading.id)?.focus();
  }
  function swimTo(id) {
    setCourse(id);
    if (state.mode === 'title') screens.show('title');
    else resume();
  }

  const nameIn = (entry) => (entry.known || entry.heard || entry.lines ? (entry.name ?? '?') : '?');
  /** what stands at the end of a line: how things are, or how far it still is */
  const endOf = (entry) => (entry.known ? entry.status : farTo(entry) ? words.far(roundFar(farTo(entry))) : '');
  const makeLine = (entry) =>
    make(
      'li',
      {},
      make(
        'button',
        {
          class: `${entry.known ? '' : 'unknown'} ${entry.heard ? 'heard' : ''} ${entry.bright ? 'bright' : ''}`,
          'aria-current': entry.id === reading.id || null,
          'data-id': entry.id,
          onclick: () => openEntry(entry),
        },
        make('i'),
        make('b', {}, nameIn(entry)),
        make('small', {}, endOf(entry)),
      ),
    );
  /** What you know comes first. Among the rest it is whatever has answered a blue whale, and then what is close. The story keeps its order */
  function makeList(entries) {
    if (reading.tab === 'story') return [make('ul', {}, ...entries.map(makeLine))];
    const hidden = entries.filter((entry) => !entry.known).sort((a, b) => Number(!!b.heard) - Number(!!a.heard) || farTo(a) - farTo(b));
    const known = entries.filter((entry) => entry.known);
    return [
      make('ul', {}, ...known.map(makeLine)),
      hidden.length > 0 && make('h3', {}, words.hidden),
      hidden.length > 0 && make('ul', {}, ...hidden.map(makeLine)),
    ].filter(Boolean);
  }
  const line = (text) => make('p', { class: 'line' }, text);
  const factsOf = ({ facts }) => make('ul', {}, ...facts.map((fact) => make('li', {}, fact)));
  const wayTo = ({ id, position }) =>
    position && setCourse && make('button', { class: 'plate', onclick: () => swimTo(id) }, make('span', {}, words.course));
  /** a page of the story */
  const tell = (entry) => [
    make('h3', {}, nameIn(entry)),
    ...entry.lines.map(line),
    !entry.known && entry.position && line(lookFor(entry)),
    factsOf(entry),
    wayTo(entry),
  ];
  /** what is known, and for the rest where to look */
  function describe(entry) {
    const { species, known } = entry;
    return [
      species && shape(species, { class: known ? 'shape' : 'shape unknown' }),
      make('h3', {}, nameIn(entry)),
      entry.heard && line(words.heard),
      known && entry.line && line(entry.line),
      entry.waits && line(words.awaken),
      species ? line(whereItLives(species)) : !known && line(entry.comes ? words.comes : lookFor(entry)),
      species && known && line(texts.eats(Object.keys(SPECIES[species].eats))),
      species && line(whatItDoes(species, state.species)),
      species && !isFriend(species) && trustDots(species),
      known && factsOf(entry),
      wayTo(entry),
    ];
  }
  const chart = (open) =>
    drawChart({
      width: at('entry').clientWidth || at('book').clientWidth,
      worlds: ENTRIES.worlds(),
      phenomena: ENTRIES.phenomena(),
      open,
      pick: openMark,
      whale:
        reading.tab === 'story' && here.voyage.id === 'cetus'
          ? here.voyage.main.filter((id) => state.awake.has(id)).length / here.voyage.main.length
          : null,
    });
  function drawEntries() {
    const entries = ENTRIES[reading.tab]();
    const open = entries.find((entry) => entry.id === reading.id);
    at('entries').replaceChildren(...makeList(entries));
    const parts = [
      make('button', { class: 'plain to-list', onclick: closeEntry }, words.list),
      reading.tab !== 'animals' && here.voyage && chart(open),
      ...(!open ? [line(words.pick)] : open.lines ? tell(open) : describe(open)),
    ];
    at('entry').replaceChildren(...parts.filter(Boolean));
  }
  function draw() {
    if (!here.voyage) reading.tab = 'animals';
    tabs.draw(reading.tab);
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
