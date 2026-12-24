// Installs the trial version on the phone or emulator that is connected, and plays: node android.mjs [folder for pictures]
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { _android as android } from 'playwright-core';
import { pictures, tryGame, turnDown } from './game.mjs';

const APP = 'io.github.alyxoo.cetus.trial';
const APKS = path.join(import.meta.dirname, '../android/app/build/outputs/apk/debug');
const [apk] = globSync('*.apk', { cwd: APKS });
if (!apk) throw new Error('nothing to try, run `gradle assembleDebug` in apps/android first');

const [device] = await android.devices();
if (!device) throw new Error('no phone and no emulator is connected');
const shell = async (command) => (await device.shell(command)).toString().trim();
const gone = new Promise((done, fail) => device.on('close', () => fail(new Error('the phone or emulator has gone'))));
/** the whole screen, with everything that Android puts on it. PNG is all that it can do */
const take = async (file) => writeFileSync(file.replace('.jpg', '.png'), await device.screenshot());

/** what the app itself does, before there is much of a picture */
async function tryApp(page) {
  const isSaved = await page.evaluate(() => window.app.save('cetus-trial.json', '{}'));
  if (!isSaved || !(await shell('ls /sdcard/Download')).includes('cetus-trial.json')) throw new Error('no file came into the downloads');
  await page.evaluate(() => window.app.keepAwake(true));
  if (await page.evaluate(() => navigator.onLine && fetch('https://example.com/').then(Boolean, () => false)))
    throw new Error('it can go online');
  console.log('it writes files and stays offline');
}
async function play() {
  await device.installApk(readFileSync(path.join(APKS, apk)));
  await shell('logcat -c');
  await shell(`am start -W -n ${APP}/io.github.alyxoo.cetus.MainActivity`);
  const page = await (await device.webView({ pkg: APP }, { timeout: 120000 })).page();
  console.log(`the page is there: ${await page.evaluate(() => navigator.userAgent)}`);
  await tryApp(page);
  await turnDown(page);
  await tryGame(page, take);
  // the back button in the pause goes on swimming
  await shell('input keyevent KEYCODE_BACK');
  await page.waitForFunction(() => document.getElementById('pause').hidden, null, { timeout: 60000, polling: 500 });
  console.log('and the back button works');
}
console.log(`${device.model()}, Android ${await shell('getprop ro.build.version.release')}`);
try {
  await Promise.race([play(), gone]);
} catch (error) {
  console.error(error);
  // if it is still there
  await Promise.race([take(path.join(pictures, 'broken.jpg')), gone]).catch(() => {});
  await Promise.race([shell('logcat -d -t 300 *:W').then(console.log), gone]).catch(() => {});
  process.exit(1);
}
process.exit(0);
