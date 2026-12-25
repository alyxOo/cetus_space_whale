// The tests that look at pictures need Playwright and Chrome: npm install --no-save playwright && npx playwright install chrome
// BROWSER=firefox or BROWSER=webkit, the engine of Safari, takes another one: npx playwright install firefox webkit
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const playwright = await import('playwright').catch(() => createRequire('/opt/npm-tools/node_modules/')('playwright'));
const CHROME = '/usr/bin/google-chrome';
const hasChrome = fs.existsSync(CHROME);
const place = hasChrome ? { executablePath: CHROME } : { channel: 'chrome' };

fs.mkdirSync(path.join(import.meta.dirname, '../shots'), { recursive: true }); // where the pictures go

/** what Chrome says on a machine without a graphics card, and what is no fault of the game */
const HARMLESS = /GPU stall|ReadPixels|KHR_parallel_shader_compile|incurring lazy initialization/; // the last one says Firefox
// what Safari says when a page asks whether it may do something in a frame, and it may not
const HARMLESS_IN_FRAMES = /^(Blocked a frame|Sandbox access violation|Permission policy)/;
export const isHarmless = (text) => HARMLESS.test(text) || HARMLESS_IN_FRAMES.test(text);

export const BROWSER = process.env.BROWSER ?? 'chrome';
/** for tests that cannot run: why not, or false */
export const isMissing = BROWSER === 'chrome' && !hasChrome && 'needs Chrome';
const FLAGS = ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
/** real: with the graphics card, or a good stand-in for it. Interfaces do not need it */
export function launch({ real = false } = {}) {
  if (BROWSER === 'chrome') return playwright.chromium.launch({ ...place, args: real ? FLAGS : [] });
  // without a screen Firefox has no WebGL. On a machine that has none: xvfb-run -a node test/game.mjs ...
  return playwright[BROWSER].launch({ headless: BROWSER !== 'firefox' || !process.env.DISPLAY });
}
/** a screen for fingers. Firefox can have one, but it cannot pretend to be a phone */
export const fingers = (touch) => ({ hasTouch: touch, ...(BROWSER === 'firefox' ? {} : { isMobile: touch }) });
