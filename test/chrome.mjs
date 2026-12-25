// The tests that look at pictures need Playwright and Chrome: npm install --no-save playwright && npx playwright install chrome
// BROWSER=firefox or BROWSER=webkit, the engine of Safari, takes another one: npx playwright install firefox webkit
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const playwright = await import('playwright').catch(() => createRequire('/opt/npm-tools/node_modules/')('playwright'));
const CHROME = '/usr/bin/google-chrome';
const place = fs.existsSync(CHROME) ? { executablePath: CHROME } : { channel: 'chrome' };

fs.mkdirSync(path.join(import.meta.dirname, '../shots'), { recursive: true }); // where the pictures go

/** what Chrome says on a machine without a graphics card, and what is no fault of the game */
export const isHarmless = (text) => /GPU stall|ReadPixels|KHR_parallel_shader_compile/.test(text);

export const BROWSER = process.env.BROWSER ?? 'chrome';
const FLAGS = ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
/** real: with the graphics card, or a good stand-in for it. Interfaces do not need it */
export const launch = ({ real = false } = {}) =>
  BROWSER === 'chrome' ? playwright.chromium.launch({ ...place, args: real ? FLAGS : [] }) : playwright[BROWSER].launch();
/** a screen for fingers. Firefox can have one, but it cannot pretend to be a phone */
export const fingers = (touch) => ({ hasTouch: touch, ...(BROWSER === 'firefox' ? {} : { isMobile: touch }) });
