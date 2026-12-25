// A magnified strip of one element in several states. usage: node test/ui/zoom.mjs  (the mouth of each kind of animal)
import path from 'node:path';
import { claimSlot } from '../slots.mjs';
import { createPage, open } from './page.mjs';

await claimSlot();
const problems = [];
const { browser, page } = await open(await createPage(), { size: [560, 150], scale: 2.5, problems });
await page.evaluate(() => ui.paintBackground('/title.jpg'));
let n = 0;
for (const species of ['humpback', 'orca', 'whaleshark'])
  for (const mouth of ['closed', 'open', 'full', 'straining']) {
    await page.evaluate(
      ([species, mouth]) => {
        ui.state.species = species;
        ui.scene('steer');
        Object.assign(ui.view, { mouth, song: 40, target: null, companions: [] });
        document.getElementById('lesson').style.display = 'none';
      },
      [species, mouth],
    );
    await page.waitForTimeout(mouth === 'straining' ? 1300 : 900);
    await page.screenshot({
      path: path.join(import.meta.dirname, `../../shots/ui-zoom-${n++}.png`),
      clip: { x: 0, y: 70, width: 560, height: 80 },
    });
  }
await browser.close();
console.log(problems.join('\n') || 'console clean');
process.exit(0);
