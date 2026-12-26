// Gives the tests the same luck every time, so that a red check means a mistake and not bad luck: npm test loads this before every test.
// LUCK=7 npm test tries another one, and node --test test/<name>.test.mjs without this file takes a new one each time.
import { chance } from '../src/core/random.js';

chance.restart(Number(process.env.LUCK ?? 1986));
