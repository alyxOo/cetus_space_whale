export default async ({ game, run, shot }) => {
  await game(async () => {
    await window.game.start({ voyage: 'cetus', species: 'humpback', auto: true });
    window.game.hold(true);
  });
  await run(22);
  await shot('all', { bare: true });
  await game(() => {
    const { parts } = window.game;
    for (const c of parts.world.group.children) void c;
  });
};
