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
const HARMLESS = /GPU stall|ReadPixels|KHR_parallel_shader_compile/;
// what Firefox says about textures that get their small copies before anything is drawn on them or that are filled strip by strip, and when a test takes the picture
// away. And in Mr Dafoe the frame around one letter is a little wrong. It stays so, because the typeface has to remain as its makers have published it, see CREDITS.md
const HARMLESS_IN_FIREFOX =
  /incurring lazy initialization|forcing the browser to clear it|After reporting 32|WebGL context was lost|Glyph bbox was incorrect/;
// what Safari says when a page asks whether it may do something in a frame, and it may not
const HARMLESS_IN_FRAMES = /^(Blocked a frame|Sandbox access violation|Permission policy)/;
export const isHarmless = (text) => [HARMLESS, HARMLESS_IN_FIREFOX, HARMLESS_IN_FRAMES].some((words) => words.test(text));

export const BROWSER = process.env.BROWSER ?? 'chrome';
/** for tests that cannot run: why not, or false */
export const isMissing = BROWSER === 'chrome' && !hasChrome && 'needs Chrome';
/**
 * real: with the graphics card, or a good stand-in for it. Interfaces do not need it. loud: sound may begin by itself, so that a play can start a voyage without a
 * click. Otherwise it needs one, as for every visitor
 */
export function launch({ real = false, loud = real } = {}) {
  if (BROWSER === 'chrome') {
    // Without a graphics card the first world takes about 15 seconds to build, and after so long Chrome takes the picture away, because it thinks that it hangs
    const args = real ? ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] : [];
    if (loud) args.push('--autoplay-policy=no-user-gesture-required');
    return playwright.chromium.launch({ ...place, args });
  }
  if (BROWSER !== 'firefox') return playwright[BROWSER].launch();
  // without a screen Firefox has no WebGL. On a machine that has none: xvfb-run -a node test/game.mjs ...
  const headless = !process.env.DISPLAY;
  return playwright.firefox.launch({
    headless,
    firefoxUserPrefs: loud ? { 'media.autoplay.default': 0, 'media.autoplay.blocking_policy': 0 } : {},
  });
}
/** a screen for fingers. Firefox can have one, but it cannot pretend to be a phone */
export const fingers = (touch) => ({ hasTouch: touch, ...(BROWSER === 'firefox' ? {} : { isMobile: touch }) });
