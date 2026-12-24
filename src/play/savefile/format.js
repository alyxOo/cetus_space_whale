// The save file as text: a small JSON file that a person can read.
import { check, isObject } from './check.js';

/** @typedef {import('./check.js').Entries} Entries */
/**
 * What was read. Either there are entries, or there is a problem with it
 * @typedef {{ entries?: Entries, date?: string, problem?: 'large' | 'broken' | 'foreign' | 'newer' }} Save
 */

export const FILE_NAME = 'cetus-space-whale-save.json';
export const LARGEST = 2e6; // characters. About a thousand endless skies, so no real save is ever too large
const FORMAT = 'cetus-space-whale-save';
const VERSION = 1;

const withLabel = (entries, date) => ({ format: FORMAT, version: VERSION, date: date.toISOString(), entries });

/** the text of a file. A person should be able to read it, so lists and short things stand on one line */
export function pack(entries, date = new Date()) {
  const text = JSON.stringify(withLabel(entries, date), null, 2);
  const inOneLine = (inside) => inside.trim().replace(/\s*\n\s*/g, ' ');
  return (
    text
      .replace(/\[([^[\]{}]+)\]/g, (_, inside) => `[${inOneLine(inside)}]`)
      .replace(/\{([^[\]{}]+)\}/g, (whole, inside) => (inOneLine(inside).length < 90 ? `{ ${inOneLine(inside)} }` : whole)) + '\n'
  );
}
/** the same as a single line, which is easier to copy */
export const packLine = (entries, date = new Date()) => JSON.stringify(withLabel(entries, date));

/**
 * @param {string} text
 * @returns {Save}
 */
export function unpack(text) {
  if (text.length > LARGEST) return { problem: 'large' };
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, '')); // some editors put this invisible mark in front
  } catch {
    return { problem: text.includes(FORMAT) ? 'broken' : 'foreign' };
  }
  if (!isObject(data) || data.format !== FORMAT) return { problem: 'foreign' };
  if (!Number.isInteger(data.version) || !isObject(data.entries)) return { problem: 'broken' };
  if (data.version > VERSION) return { problem: 'newer' };
  return { entries: check(data.entries), date: data.date };
}
/**
 * @param {Blob | string} source a file, or the text of one
 * @returns {Promise<Save>}
 */
export async function read(source) {
  if (typeof source === 'string') return unpack(source);
  return source.size > LARGEST ? { problem: 'large' } : unpack(await source.text());
}
