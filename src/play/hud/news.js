// The big names of places, and news, one line after the other.
import { at, restart, setClass, writeOnPlate } from '../page/elements.js';

const ARRIVAL = { shows: 5.5, fades: 0.8 }; // seconds, for the second see display.css
const NEWS_MINIMUM = 1.5; // seconds that a line stays at least, even if the next one waits. Lines of the story always stay as long as they have to
const READS = 14; // letters of the story that one reads in a second, after a moment to notice them
const MOST_WAITING = 3;

/** announce(text) tells it to screen readers */
export function createArrival(announce) {
  const arrival = at('arrival');
  let left = 0; // seconds until nothing of it is left to see
  return {
    get isShown() {
      return left > 0;
    },
    show(title, line = '') {
      arrival.children[0].textContent = title;
      arrival.children[1].textContent = line;
      arrival.classList.remove('away');
      restart(arrival, 'show');
      left = ARRIVAL.shows + ARRIVAL.fades;
      announce(line ? `${title}. ${line}` : title);
    },
    forget() {
      left = 0;
      arrival.classList.add('away');
    },
    update(dt) {
      if (left > 0 && (left -= dt) <= ARRIVAL.fades) arrival.classList.add('away');
    },
  };
}

/** isBusy(): something else stands where the news are shown. They wait for that, and whatever was there goes on afterwards */
export function createNews(announce, isBusy) {
  const news = at('news');
  const waiting = [];
  let left = 0;
  let age = 0;
  let isTale = false; // the line that is shown belongs to the story
  function say(text, seconds = 4, ofTale = false) {
    if (waiting.some((n) => n.text === text) || (left > 0 && news.textContent === text)) return;
    waiting.push({ text, seconds, ofTale });
    if (waiting.length > MOST_WAITING) waiting.shift();
  }
  return {
    say: (text, seconds) => say(text, seconds),
    /** a line of the story. It looks different from the rest, and nothing cuts it short */
    tell: (text) => say(text, 2 + text.length / READS, true),
    forget() {
      waiting.length = left = 0;
      news.classList.add('away');
    },
    update(dt) {
      if (isBusy()) return void news.classList.add('away');
      left -= dt;
      age += dt;
      if (waiting.length && (left <= 0 || (age > NEWS_MINIMUM && !isTale))) {
        const next = waiting.shift();
        writeOnPlate(news, next.text);
        isTale = next.ofTale;
        setClass(news, 'tale', isTale);
        left = next.seconds;
        age = 0;
        announce(news.textContent);
      }
      setClass(news, 'away', left <= 0);
    },
  };
}
