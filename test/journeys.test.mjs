// Whole journeys: what a player goes through between the title and the finale, with the real rules, animals and landmarks but without a page
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { game, run } from './whole.mjs';

const { state, logbook } = game;

test('every landmark can be found, also those that lie right above a world', async () => {
  for (const voyage of ['cetus', 'solar', 'endless']) {
    await game.start({ voyage, seed: 7 });
    const { flight, phenomena } = game.parts;
    for (const place of phenomena.list) {
      if (place.kind === 'meteors') continue; // they come to you
      const { position, radius } = place;
      // from outside, where the sign leads you
      flight.put(position.clone().addScaledVector(position.clone().normalize(), radius * 0.9), position);
      run(1);
      assert.ok(logbook.phenomena[place.id], `${place.name} in ${voyage}`);
    }
    game.leave();
  }
  assert.equal(state.mode, 'title');
});
