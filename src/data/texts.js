// Every word on screen, from the files in texts/. Keys are written in square brackets and drawn as key caps: '[Space]'.
// Elements in index.html name their text with data-text="title.start", data-label does the same for the spoken name.
import { animals } from './texts/animals.js';
import { menus } from './texts/menus.js';
import { story } from './texts/story.js';
import { swimming } from './texts/swimming.js';

export const texts = { ...menus, ...swimming, ...animals, story };

/** 'Tap [Space] to call' as pieces: { key: 'Space' } or { text: 'to call' } */
export const pieces = (line) =>
  line
    .split(/(\[[^\]]+\])/)
    .filter(Boolean)
    .map((part) => (part[0] === '[' ? { key: part.slice(1, -1) } : { text: part }));
