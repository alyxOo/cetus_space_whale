// Finding, building and changing the elements of the page, and writing texts into them. Everything that touches the page uses these.
import { pieces, texts } from '../../data/texts.js';

const DRAWN = new Set(['svg', 'circle', 'line', 'path', 'polygon', 'rect', 'title', 'use', 'g']); // these belong to SVG

/**
 * the element with this id. Which kind it is stands in index.html
 * @returns {any}
 */
export const at = (id) => document.getElementById(id);
/**
 * every element that fits a CSS selector, inside of another one if you give it
 * @returns {any[]}
 */
export const allOf = (selector, inside = document) => [...inside.querySelectorAll(selector)];

/**
 * Builds an element: make('button', { class: 'plate', onclick }, child, 'text', ...). Attributes and children without a value are left out
 * @param {string} tag
 * @param {Record<string, any>} [attributes]
 * @param {...any} children
 * @returns {any}
 */
export function make(tag, attributes = {}, ...children) {
  const e = DRAWN.has(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined) continue;
    if (name === 'onclick') /** @type {HTMLElement} */ (e).onclick = value;
    else if (name.startsWith('aria-') || name === 'data-chosen') e.setAttribute(name, value);
    else if (value !== false) e.setAttribute(name, value === true ? '' : value);
  }
  e.append(...children.filter((child) => child !== null && child !== undefined && child !== false));
  return e;
}
/** the outline of an animal */
export const shape = (species, attributes) =>
  make('svg', { 'aria-hidden': 'true', ...attributes }, make('use', { href: '#shape-' + species }));

export const setClass = (element, name, on) => element.classList.contains(name) !== !!on && element.classList.toggle(name, !!on);
/** plays the animation of a class once more */
export function restart(element, name) {
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}

/** shows a text only when it has changed, because touching the page costs time. Tells whether it has */
export function createLabel(element) {
  let shown = null;
  return (value) => {
    if (value === shown) return false;
    shown = value;
    element.textContent = value;
    return true;
  };
}

/** follows a path like 'title.start' into the texts */
const textAt = (path) => path.split('.').reduce((branch, key) => branch[key], texts);
/** Writes every word into the page that index.html only names */
export function fillTexts() {
  for (const e of allOf('[data-text]')) e.textContent = textAt(e.dataset.text);
  for (const e of allOf('[data-label]')) {
    e.setAttribute('aria-label', textAt(e.dataset.label));
    if (e.tagName === 'BUTTON') e.title = textAt(e.dataset.label);
  }
}
/** 'Tap [Space] to call' with real key caps */
export const writeWithKeys = (element, line) =>
  element.replaceChildren(...pieces(line).map((piece) => piece.text ?? make('kbd', {}, piece.key)));
/** the same on a plate that is as narrow as the words. By itself one with two lines stays as wide as it may get */
export function writeOnPlate(plate, line) {
  writeWithKeys(plate, line);
  plate.style.width = '';
  const words = document.createRange();
  words.selectNodeContents(plate);
  const { paddingLeft, paddingRight } = getComputedStyle(plate);
  plate.style.width = `${Math.ceil(words.getBoundingClientRect().width + parseFloat(paddingLeft) + parseFloat(paddingRight)) + 1}px`;
}
