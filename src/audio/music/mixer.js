// The mixing desk of the band: a fader for every player, the chorus of the strings, and the dip with every kick drum.
import { MOODS } from './moods.js';
import { PLAYERS } from './players.js';

/**
 * a chorus as in the string machines of that time: two copies, a little late and never quite in tune
 * @param {import('../engine.js').Engine} engine
 */
function createChorus({ gain, panner, delay, swing }, target) {
  const input = gain(1, gain(0.5, target));
  const swings = [
    { late: 0.013, side: -0.8, speed: 0.31 },
    { late: 0.019, side: 0.8, speed: 0.43 },
  ].map(({ late, side, speed }) => {
    const copy = delay(late, panner(side, gain(0.75, target)));
    input.connect(copy);
    return swing(speed, gain(0.0028, copy.delayTime));
  });
  return { input, stop: (at) => swings.forEach((one) => one.stop(at)) };
}

/** @param {import('../engine.js').Engine} engine */
export function createMixer(engine) {
  const { context, gain, filter, out } = engine;
  const stage = gain(0, out.music.water);
  stage.gain.setTargetAtTime(1, context.currentTime, 0.5);
  const pump = gain(1, stage);
  const chorus = createChorus(engine, pump);
  const strings = filter('highpass', 170, 0.5, chorus.input); // leaves the low notes to the bass
  const ways = { strings, soft: pump, steady: stage };
  /** @type {Record<string, GainNode>} */
  const faders = {};
  const goals = {}; // where each fader is going, as a share of the loudness of its player
  for (const [name, { way, reverb, echo }] of Object.entries(PLAYERS)) {
    goals[name] = 0;
    faders[name] = gain(0, ways[way]);
    if (reverb) faders[name].connect(gain(reverb, out.music.reverb));
    if (echo) faders[name].connect(gain(echo, out.music.echo));
  }
  faders.hall = gain(1, out.music.reverb); // nobody's: here the crash cymbal rings in the reverb, much longer and louder than the hat

  return {
    faders,
    /** is this player heard at all right now? */
    plays: (name) => goals[name] > 0,
    /** worlds: how many are awake. seconds: how slowly the faders move */
    set(mood, worlds, seconds = 0.7) {
      for (const [name, { joins, leaves = Infinity, loud }] of Object.entries(PLAYERS)) {
        const here = (worlds >= joins || mood === 'finale') && worlds < leaves;
        const goal = here ? MOODS[mood][name] : 0;
        if (goal === goals[name]) continue;
        goals[name] = goal;
        faders[name].gain.setTargetAtTime(goal * loud, context.currentTime, seconds);
      }
    },
    /** makes room for a kick drum */
    dip(at, seconds) {
      pump.gain.cancelScheduledValues(at);
      pump.gain.setValueAtTime(0.5, at);
      pump.gain.linearRampToValueAtTime(1, at + seconds);
    },
    /** fades everything out for good, also what goes past the stage into the reverb and into the echo */
    close(seconds) {
      const now = context.currentTime;
      for (const { gain: level } of [stage, ...Object.values(faders)]) {
        level.cancelScheduledValues(now);
        level.setTargetAtTime(0, now, seconds / 3);
      }
      chorus.stop(now + seconds * 2);
      setTimeout(() => stage.disconnect(), seconds * 2000);
    },
  };
}
