// How long loading takes and how the frame splits up. Software drawing, so only the shares count
export default async ({ game, log, options }) => {
  const { species = 'humpback' } = options;
  await game(async (species) => {
    window.game.logbook.animals[species] = 9;
    await window.game.start({ voyage: 'cetus', species, auto: true });
    window.game.hold(true);
  }, species);
  const result = await game(() => {
    const { parts, tick, draw } = window.game;
    const info = window.game.renderer.info;
    for (let i = 0; i < 600; i++) tick(1 / 30);
    const names = {
      life: 'update',
      world: 'update',
      phenomena: 'update',
      krill: 'update',
      gates: 'update',
      rocks: 'update',
      constellation: 'update',
      rules: 'display',
      view: 'update',
      flight: 'step',
      ambience: 'update',
    };
    const spent = {};
    for (const [name, method] of Object.entries(names)) {
      const part = parts[name];
      if (!part) continue;
      const old = part[method].bind(part);
      spent[name] = 0;
      part[method] = (...args) => {
        const t = performance.now();
        const r = old(...args);
        spent[name] += performance.now() - t;
        return r;
      };
    }
    const t0 = performance.now();
    for (let i = 0; i < 600; i++) tick(1 / 60);
    const whole = (performance.now() - t0) / 600;
    for (const k of Object.keys(spent)) spent[k] = +(spent[k] / 600).toFixed(3);
    info.autoReset = false;
    info.reset();
    draw();
    return {
      whole: +whole.toFixed(3),
      spent,
      calls: info.render.calls,
      triangles: info.render.triangles,
      programs: info.programs.length,
      textures: info.memory.textures,
      geometries: info.memory.geometries,
    };
  });
  log(JSON.stringify(result, null, 1));
};
