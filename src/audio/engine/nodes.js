// The nodes a sound is built from, one line for each: made, set, and connected to where it goes.
// A target is another node, or a parameter of one that shall move.

const PATIENCE = 0.4; // seconds. Whoever has not asked for something for so long does not want it any more

/** @param {BaseAudioContext} context */
export function createNodes(context) {
  const gain = (value, ...targets) => {
    const node = context.createGain();
    node.gain.value = value;
    targets.forEach((target) => node.connect(target));
    return node;
  };
  /** @param {BiquadFilterType} type */
  const filter = (type, pitch, q, target) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = pitch;
    node.Q.value = q;
    node.connect(target);
    return node;
  };
  /** place: -1 left, 1 right */
  const panner = (place, target) => {
    const node = context.createStereoPanner();
    node.pan.value = place;
    node.connect(target);
    return node;
  };
  const delay = (seconds, target, longest = 1) => {
    const node = context.createDelay(longest);
    node.delayTime.value = seconds;
    node.connect(target);
    return node;
  };
  /**
   * a wave that goes on for ever, or until it is told to stop. cents: how far it is out of tune, 100 are a half tone
   * @param {number} pitch in Hz
   * @param target
   * @param {{ type?: OscillatorType, cents?: number, at?: number, until?: number }} [options]
   */
  const swing = (pitch, target, { type = 'sine', cents, at = 0, until } = {}) => {
    const node = context.createOscillator();
    node.type = type;
    node.frequency.value = pitch;
    if (cents !== undefined) node.detune.value = cents;
    node.connect(target);
    node.start(at);
    if (until !== undefined) node.stop(until);
    return node;
  };
  /**
   * plays a buffer once or in a loop. from: seconds into the buffer, seconds: how long
   * @param {AudioBuffer} buffer
   * @param {{ to: AudioNode, at?: number, speed?: number, loop?: boolean, from?: number, seconds?: number }} options
   */
  const play = (buffer, { to, at = context.currentTime, speed = 1, loop = false, from = 0, seconds }) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.playbackRate.value = speed;
    source.connect(to);
    source.start(at, from);
    if (seconds) source.stop(at + seconds);
    return source;
  };
  /**
   * For what is asked for in every frame, such as the wind of your speed. It goes to 0 by itself as soon as nobody asks any more: another animal, another
   * voyage or a pause. slow: about how many seconds it takes to get there
   * @param {AudioParam} level
   */
  const whileAsked = (level, value, slow) => {
    const now = context.currentTime;
    level.cancelScheduledValues(now);
    level.setTargetAtTime(value, now, slow);
    level.setTargetAtTime(0, now + PATIENCE, slow);
  };
  const bufferOf = (samples, rate) => {
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  };
  return { gain, filter, panner, delay, swing, play, whileAsked, bufferOf };
}
