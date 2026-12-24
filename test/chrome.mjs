// The tests that look at pictures need Playwright and Chrome: npm install --no-save playwright && npx playwright install chrome
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { chromium } = await import('playwright').catch(() => createRequire('/opt/npm-tools/node_modules/')('playwright'));
const CHROME = '/usr/bin/google-chrome';
const place = fs.existsSync(CHROME) ? { executablePath: CHROME } : { channel: 'chrome' };

fs.mkdirSync(path.join(import.meta.dirname, '../shots'), { recursive: true }); // where the pictures go

/** real: with the graphics card, or a good stand-in for it. Interfaces do not need it */
export const launch = ({ real = false } = {}) =>
  chromium.launch({
    ...place,
    args: real ? ['--use-angle=vulkan', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] : [],
  });
