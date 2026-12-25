// The big names of places, and news, one line after the other.
import { at, restart, writeWithKeys } from '../page/elements.js';

const ARRIVAL_SHOWS = 5.5; // seconds
const NEWS_MINIMUM = 1.5; // seconds that a line stays at least, even if the next one waits
const MOST_WAITING = 3;

/** announce(text) tells it to screen readers */
export function createArrival(announce) {
  const arrival = at('arrival');
  let left = 0;
  return {
    get isShown() {
      return left > 0;
    },
    show(title, line = '') {
      arrival.children[0].textContent = title;
      arrival.children[1].textContent = line;
      arrival.classList.remove('away');
      restart(arrival, 'show');
      left = ARRIVAL_SHOWS;
      announce(line ? `${title}. ${line}` : title);
    },
    forget() {
      left = 0;
      arrival.classList.add('away');
    },
    update(dt) {
      if (left > 0 && (left -= dt) <= 0) arrival.classList.add('away');
    },
  };
}

export function createNews(announce) {
  const news = at('news');
  const waiting = [];
  let left = 0;
  let age = 0;
  return {
    get isShown() {
      return left > 0;
    },
    say(text, seconds = 4) {
      if (waiting.some((n) => n.text === text) || (left > 0 && news.textContent === text)) return;
      waiting.push({ text, seconds });
      if (waiting.length > MOST_WAITING) waiting.shift();
    },
    forget() {
      waiting.length = left = 0;
      news.classList.add('away');
    },
    update(dt) {
      left -= dt;
      age += dt;
      if (waiting.length && (left <= 0 || age > NEWS_MINIMUM)) {
        const next = waiting.shift();
        writeWithKeys(news, next.text);
        news.classList.remove('away');
        left = next.seconds;
        age = 0;
        announce(news.textContent);
      } else if (left <= 0) news.classList.add('away');
    },
  };
}
