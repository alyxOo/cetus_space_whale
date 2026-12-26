// Several tests may run at once on a small machine. Only two browsers run at the same time, the others wait here.
import fs from 'node:fs';

export async function claimSlot() {
  for (;;) {
    for (const k of [1, 2]) {
      const dir = '/tmp/lab-slot-' + k;
      try {
        if (Date.now() - fs.statSync(dir).mtimeMs > 600000) fs.rmdirSync(dir);
      } catch {
        /* free */
      }
      try {
        fs.mkdirSync(dir);
        const release = () => fs.rmSync(dir, { recursive: true, force: true });
        process.on('exit', release);
        for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(1));
        return release;
      } catch {
        /* taken */
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}
