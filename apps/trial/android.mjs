// Installs the trial version on the phone or emulator that is connected, and plays: node android.mjs [folder for pictures]
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { _android as android } from 'playwright-core';
import { pictures, tryGame, WEAK } from './game.mjs';

const APP = 'io.github.alyxoo.cetus.trial';
const FLAGS = '/data/local/tmp/webview-command-line';
const APKS = path.join(import.meta.dirname, '../android/app/build/outputs/apk/debug');
const [apk] = globSync('*.apk', { cwd: APKS });
if (!apk) throw new Error('nothing to try, run `gradle assembleDebug` in apps/android first');

const [device] = await android.devices();
if (!device) throw new Error('no phone and no emulator is connected');
const shell = async (command) => (await device.shell(command)).toString().trim();
const gone = new Promise((done, fail) => device.on('close', () => fail(new Error('the phone or emulator has gone'))));
/** the whole screen, with everything that Android puts on it. PNG is all that it can do */
const take = async (file) => writeFileSync(file.replace('.jpg', '.png'), await device.screenshot());

/** Starts the app anew. flags: for the web view, which only listens to them on an emulator and in a trial version */
async function open(flags = '') {
  await shell(`am force-stop ${APP}`);
  await shell(`echo "_ ${flags}" > ${FLAGS}`);
  await shell(`am start -W -n ${APP}/io.github.alyxoo.cetus.MainActivity`);
  const view = await device.webView({ pkg: APP }, { timeout: 120000 });
  return view.page();
}
/** What the app itself does. Without WebGL the page says that it cannot show the game, and has time for everything else */
async function tryApp() {
  const page = await open('--disable-webgl --disable-3d-apis');
  console.log(`the page is there: ${await page.evaluate(() => navigator.userAgent)}`);
  await page.waitForFunction(() => !document.getElementById('lost').hidden, null, { timeout: 120000, polling: 500 });
  await take(path.join(pictures, 'without-webgl.jpg'));
  const files = async () => (await shell('ls /sdcard/Download')).split(/\s+/).filter((name) => name.includes('cetus-trial'));
  const save = async (text) => {
    if (!(await page.evaluate((all) => window.app.save('cetus-trial.json', all), text))) throw new Error('no file came into the downloads');
    const names = await files();
    const content = await shell('cat /sdcard/Download/cetus-trial.json');
    if (names.length !== 1 || content !== text) throw new Error(`it should be one file with ${text}, but ${names} holds ${content}`);
  };
  await save('{"awake":["mira","menkar"]}');
  await save('{}');
  await shell('rm /sdcard/Download/cetus-trial.json');
  await save('{"awake":["mira"]}');
  await page.evaluate(() => window.app.keepAwake(true));
  if (await page.evaluate(() => fetch('https://example.com/').then(Boolean, () => false))) throw new Error('it can go online');
  console.log('it keeps one file up to date, makes a new one when that has gone, and stays offline');
  await page.evaluate((prefs) => localStorage.setItem('cetus2-prefs', JSON.stringify(prefs)), WEAK);
  await page.waitForTimeout(10000); // it reaches the disk a little later
  // on this screen there is nowhere to go back to, so the app steps aside
  await shell('input keyevent KEYCODE_BACK');
  const isInFront = async () => (await shell('dumpsys activity activities | grep -i resumedactivity')).includes(APP);
  for (let i = 0; await isInFront(); i++) {
    if (i > 20) throw new Error(`the back button does not leave the app. ${await shell('dumpsys window | grep mCurrentFocus')}`);
    await page.waitForTimeout(1000);
  }
  console.log('the back button leaves it');
}
async function play() {
  await device.installApk(readFileSync(path.join(APKS, apk)));
  await shell('logcat -c');
  await shell('settings put secure immersive_mode_confirmations confirmed'); // else the system explains full screens first, and wants a tap on "Got it"
  await tryApp();
  const page = await open();
  await tryGame(page, { take });
  await shell('input keyevent KEYCODE_BACK');
  await page.waitForFunction(() => document.getElementById('pause').hidden, null, { timeout: 60000, polling: 500 });
  console.log('and the back button goes on from a pause');
}
console.log(`${device.model()}, Android ${await shell('getprop ro.build.version.release')}`);
try {
  await Promise.race([play(), gone]);
} catch (error) {
  console.error(error);
  // if it is still there
  await Promise.race([take(path.join(pictures, 'broken.jpg')), gone]).catch(() => {});
  await Promise.race([shell(`logcat -d *:W | grep -i "cetus\\|chromium\\|AndroidRuntime" | tail -n 60`).then(console.log), gone]).catch(
    () => {},
  );
  process.exit(1);
}
process.exit(0);
