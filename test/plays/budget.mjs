// What is in the scene: triangles, draw calls and shader programs by object. options: species, voyage, seconds
export default async ({ game, log, run, options }) => {
  const { species = 'humpback', seconds = 40, voyage = 'cetus' } = options;
  await game(
    async ({ species, voyage }) => {
      window.game.logbook.animals[species] = 9;
      await window.game.start({ voyage, species, auto: true });
      window.game.hold(true);
    },
    { species, voyage },
  );
  await run(Number(seconds));
  const rows = await game(() => {
    const { renderer, draw, camera } = window.game;
    draw();
    const list = [];
    const programs = new Map();
    let root = window.game.player.mesh;
    while (root.parent) root = root.parent;
    const visit = (o, path, visible) => {
      const shown = visible && o.visible;
      if (o.geometry && o.material) {
        const g = o.geometry;
        const n =
          ((g.index?.count ?? g.attributes.position.count) / 3) *
          (g.isInstancedBufferGeometry ? Math.min(g.instanceCount, g._maxInstanceCount ?? 1e9) : o.isInstancedMesh ? o.count : 1);
        const p = renderer.properties.get(o.material).currentProgram;
        if (p) programs.set(p.id, [...(programs.get(p.id) ?? []), path + '/' + (o.name || o.type)]);
        list.push({
          path,
          name: o.name || o.type,
          n: o.isPoints || o.isLine ? 0 : Math.round(n),
          shown,
          program: p?.id,
          far: Math.round(o.getWorldPosition(camera.position.clone()).distanceTo(camera.position)),
        });
      }
      for (const c of o.children) visit(c, path + '/' + (o.name || o.type[0]), shown);
    };
    visit(root, '', true);
    return {
      list: list
        .filter((x) => x.shown)
        .sort((a, b) => b.n - a.n)
        .slice(0, 45),
      shownPrograms: new Set(list.filter((x) => x.shown).map((x) => x.program)).size,
      all: programs.size,
      infoPrograms: renderer.info.programs.length,
      total: list.filter((x) => x.shown).reduce((s, x) => s + x.n, 0),
      objects: list.length,
    };
  });
  log(rows.list.map((r) => `${String(r.n).padStart(8)} ${r.path}/${r.name} program ${r.program} far ${r.far}`).join('\n'));
  delete rows.list;
  log(JSON.stringify(rows));
};
