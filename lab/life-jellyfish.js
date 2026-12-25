// one portrait of every kind of drifter. options: kind (separated by commas), wake (how brightly it shines, 0 to 1)
import { done, look, options, scene, shared, snap } from './kit.js';
import { createJellyfish, JELLY_KINDS } from '../src/life/jellyfish.js';
import { startSky } from './life-sky.js';

startSky();
shared.uSunP.value.set(-60000, 30000, -40000);
shared.uT.value = 20;
const jellyfish = createJellyfish({ bodies: [], clouds: [] }, scene);
for (const kind of options.kind ? options.kind.split(',') : JELLY_KINDS) {
  jellyfish.list.forEach((j) => (j.home = null));
  jellyfish.chains.forEach((c) => (c.home = null));
  const own = jellyfish.list.filter((j) => j.name === kind);
  own.slice(0, own[0]?.swarm >= 0 ? 9 : 1).forEach((j, i) => {
    j.home = {};
    j.position.set(i ? Math.sin(i * 2.4) * 2.4 : 0, i ? Math.cos(i * 3.7) * 1.5 : 0, i ? Math.sin(i * 5.1) * 2.4 : 0);
    j.axis.set(0.12, 1, 0.1).normalize();
    j.kind = { ...j.kind, lean: 0.1 };
    j.wake = Number(options.wake ?? 0.25);
  });
  const r = own[0]?.radius ?? 60;
  const down = { lion: 2.2, box: 0.9, crystal: 0.7, moon: 0.3, crown: 0.8, comb: 0.8 }[kind] ?? 0;
  const far = { lion: 8.5, box: 6, crystal: 5, moon: 3.6, crown: 5, comb: 6, immortal: 12, angel: 9 }[kind] ?? 3.4;
  if (kind === 'siphonophore') {
    const c = jellyfish.chains[0];
    c.home = {};
    c.position.set(0, 0, 0);
    c.along.set(1, 0.1, 0.1).normalize();
    c.wake = 0.4;
  }
  jellyfish.update(1 / 60, own[0]?.position ?? jellyfish.chains[0].position);
  look([r * far * 0.62, r * (0.5 - down * 0.4), r * far * 0.78], [0, -r * down, 0], 38);
  await snap(kind);
}
done();
