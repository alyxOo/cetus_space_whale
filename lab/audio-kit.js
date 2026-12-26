// Renders sound without a loudspeaker and saves it as a wav file in shots/
export function wav(buffer) {
  const channels = buffer.numberOfChannels;
  const length = buffer.length;
  const view = new DataView(new ArrayBuffer(44 + length * channels * 2));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + length * channels * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, length * channels * 2, true);
  const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  for (let i = 0, at = 44; i < length; i++)
    for (let c = 0; c < channels; c++, at += 2) view.setInt16(at, Math.max(-1, Math.min(1, data[c][i])) * 32767, true);
  return new Uint8Array(view.buffer);
}
export async function saveSound(name, buffer) {
  const bytes = wav(buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  await window.saveFile(name + '.wav', btoa(text));
}
/** runs the plan on a sound card that is not there. steps: [[seconds, action], ...] happen on the way */
export async function render(seconds, prepare, steps = []) {
  const context = new OfflineAudioContext(2, seconds * 44100, 44100);
  const parts = await prepare(context);
  // the sound card can only stop between blocks of 128 samples, so actions within one block happen together
  const blocks = new Map();
  for (const [at, action] of steps) {
    const block = Math.round((at * 44100) / 128);
    if (block * 128 < context.length) blocks.set(block, [...(blocks.get(block) ?? []), action]);
  }
  for (const [block, actions] of blocks)
    context.suspend((block * 128) / 44100).then(() => {
      actions.forEach((action) => action(parts));
      context.resume();
    });
  const began = performance.now();
  const buffer = await context.startRendering();
  return { buffer, cost: (performance.now() - began) / 1000 / seconds };
}
