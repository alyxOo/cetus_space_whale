// Every lesson on the display has a moment in which it comes, and something that ends it for good.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { texts } from '../src/data/texts.js';

const folder = path.join(import.meta.dirname, '../src/play');
const code = fs
  .readdirSync(folder, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.js') && !file.startsWith('hud')) // the display itself only passes them on
  .map((file) => fs.readFileSync(path.join(folder, file), 'utf8'))
  .join('\n');

test('every lesson is taught at some moment, and learned by doing it', () => {
  for (const id of Object.keys(texts.lessons)) {
    assert.match(code, new RegExp(`teach\\('${id}'|^    ${id}: `, 'm'), `nobody teaches ${id}`); // most of them stand in the table of rules/lessons.js
    assert.match(code, new RegExp(`learned\\('${id}'\\)`), `${id} would come again and again`);
  }
});
