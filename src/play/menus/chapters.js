// The story in the logbook: how it began, what each world has given back so far, and how it ends. The words stand in data/texts/story.js.
import { texts } from '../../data/texts.js';
import { here } from '../page/voyage.js';
import { logbook, state } from '../state.js';

/** the page of a world. As long as it sleeps you only know which part is missing */
function describePart(body) {
  const { parts, answers, book } = texts.story;
  const isAwake = state.awake.has(body.id);
  const part = parts[body.id];
  const { id, position, radius } = body;
  const lines = isAwake ? [part?.memory ?? answers[body.spec?.surface] ?? ''] : [book.kept];
  if (isAwake && part) lines.push(`${part.stirs}.`);
  const name = part?.name ?? (isAwake || state.visited.has(id) ? body.name : null);
  return {
    id,
    name,
    position,
    radius,
    lines,
    facts: (isAwake && part?.facts) || [],
    known: isAwake,
    status: isAwake && part ? body.name : '',
  };
}
/** the record flies through the solar system, and somebody has to find it first */
function describeRecord(place) {
  const { book, truths } = texts.story;
  const known = place.id in logbook.phenomena;
  const { id, position, radius } = place;
  return {
    id,
    name: book.record,
    position,
    radius,
    lines: [known ? texts.news.record + '.' : book.flies],
    facts: known ? truths.solar.record : [],
    known,
    status: '',
  };
}

/** every page, in the order of the story */
export function chapters() {
  const { voyage, phenomena } = here;
  if (!voyage) return [];
  const { openings, truths, book } = texts.story;
  const { heading, lines } = texts.finale[voyage.id];
  const facts = truths[voyage.id];
  const isOver = state.finished;
  const record = phenomena.find(({ id }) => id === 'voyager');
  const middle =
    voyage.id === 'solar'
      ? [record].filter(Boolean).map(describeRecord)
      : voyage.main.map((id) => describePart(voyage.bodies.find((body) => body.id === id)));
  return [
    { id: 'opening', name: book.opening, lines: openings[voyage.id], facts: facts.opening, known: true, status: '' },
    ...middle,
    {
      id: 'ending',
      name: isOver ? heading : book.ending,
      lines: isOver ? lines(voyage.bodies.filter(({ id }) => !state.awake.has(id)).length) : [book.open],
      facts: isOver ? facts.ending : [],
      known: isOver,
      status: '',
    },
  ].map((entry) => ({ ...entry, bright: entry.known }));
}
