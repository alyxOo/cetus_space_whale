// Installs the trial version on the phone or emulator that is connected, and plays: node android.mjs [folder for pictures]
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { _android as android } from 'playwright-core';
import { pictures, tryGame } from './game.mjs';

const APP = 'io.github.alyxoo.cetus.trial';
const APKS = path.join(import.meta.dirname, '../android/app/build/outputs/apk/debug');
const [apk] = globSync('*.apk', { cwd: APKS });
if (!apk) throw new Error('nothing to try, run `gradle assembleDebug` in apps/android first');

const [device] = await android.devices();
if (!device) throw new Error('no phone and no emulator is connected');
console.log(`${device.model()}, Android ${(await device.shell('getprop ro.build.version.release')).toString().trim()}`);
await device.installApk(readFileSync(path.join(APKS, apk)));
await device.shell('logcat -c');
await device.shell(`am start -W -n ${APP}/io.github.alyxoo.cetus.MainActivity`);
/** the whole screen, with everything that Android puts on it. PNG is all that it can do */
const take = async (file) => writeFileSync(file.replace('.jpg', '.png'), await device.screenshot());
try {
  const view = await device.webView({ pkg: APP }, { timeout: 120000 });
  await tryGame(await view.page(), take);
  const downloads = async () => (await device.shell('ls /sdcard/Download')).toString();
  const page = await view.page();
  const isSaved = await page.evaluate(() => window.app.save('cetus-trial.json', '{}'));
  if (!isSaved || !(await downloads()).includes('cetus-trial.json')) throw new Error('no file came into the downloads');
  console.log('and writes files');
} catch (error) {
  await take(path.join(pictures, 'broken.jpg'));
  console.log((await device.shell('logcat -d -t 400 *:W')).toString());
  throw error;
}
await device.close();
process.exit(0);
